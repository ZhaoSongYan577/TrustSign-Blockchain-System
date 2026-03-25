/**
 * TrustSign PDF 防伪证书服务
 *
 * 本模块负责在合同已经真实上链后，动态生成 PDF 防伪证书。
 * 证书中会包含：
 * 1. 合同基础信息
 * 2. 各方签署时间
 * 3. RSA 签名记录
 * 4. 真实链上交易哈希与区块信息
 * 5. 全局斜体水印：TrustSign 防伪存证
 */

const fs = require('fs');
const PDFDocument = require('pdfkit');

function createServiceError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

const BUILTIN_FONTS = {
  regular: 'Helvetica',
  bold: 'Helvetica-Bold',
  italic: 'Helvetica-Oblique'
};

function resolveExistingFontPath(fontPaths = []) {
  return fontPaths.find((fontPath) => {
    try {
      return Boolean(fontPath && fs.existsSync(fontPath));
    } catch (error) {
      return false;
    }
  }) || null;
}

function resolveFontProfile() {
  const configuredFontPath = process.env.TRUSTSIGN_PDF_FONT_PATH
    ? String(process.env.TRUSTSIGN_PDF_FONT_PATH).trim()
    : '';
  const regularFontPath = resolveExistingFontPath([
    configuredFontPath,
    'C:\\Windows\\Fonts\\msyh.ttf',
    'C:\\Windows\\Fonts\\msyh.ttc',
    'C:\\Windows\\Fonts\\simhei.ttf',
    'C:\\Windows\\Fonts\\simkai.ttf'
  ]);
  const boldFontPath = resolveExistingFontPath([
    'C:\\Windows\\Fonts\\msyhbd.ttf',
    'C:\\Windows\\Fonts\\simhei.ttf',
    regularFontPath
  ]);

  if (!regularFontPath) {
    return {
      ...BUILTIN_FONTS,
      hasCjk: false
    };
  }

  return {
    regular: regularFontPath,
    bold: boldFontPath || regularFontPath,
    italic: regularFontPath,
    hasCjk: true
  };
}

function applyFont(doc, fontProfile, style = 'regular', size = 11, color = '#111827') {
  const fontName = fontProfile[style] || fontProfile.regular;

  try {
    doc.font(fontName);
  } catch (error) {
    doc.font(BUILTIN_FONTS[style] || BUILTIN_FONTS.regular);
  }

  doc.fontSize(size);
  doc.fillColor(color);
}

function formatDateTime(value) {
  if (!value) {
    return '暂无';
  }

  return new Date(value).toLocaleString('zh-CN', {
    hour12: false
  });
}

function drawWatermark(doc, fontProfile, text = 'TrustSign 防伪存证') {
  const pageWidth = doc.page.width;
  const pageHeight = doc.page.height;

  doc.save();
  doc.rotate(-30, {
    origin: [pageWidth / 2, pageHeight / 2]
  });
  applyFont(doc, fontProfile, fontProfile.hasCjk ? 'regular' : 'italic', 34, '#D1D5DB');
  doc.fillOpacity(0.22);

  for (let y = -pageHeight; y < pageHeight * 1.8; y += 150) {
    for (let x = -pageWidth; x < pageWidth * 1.8; x += 250) {
      doc.text(text, x, y, {
        lineBreak: false
      });
    }
  }

  doc.restore();
  doc.fillOpacity(1);
}

function writeKeyValue(doc, fontProfile, label, value, options = {}) {
  applyFont(doc, fontProfile, 'bold', 11, '#334155');
  doc.text(`${label}：`, options.x, options.y, {
    continued: true,
    width: options.width || 500
  });
  applyFont(doc, fontProfile, 'regular', 11, '#111827');
  doc.text(String(value || '暂无'), {
    width: options.width || 500
  });
}

function buildFileName(contract) {
  return `TrustSign-Certificate-${contract.contractNo}.pdf`;
}

function ensureVerticalSpace(doc, fontProfile, requiredHeight = 100) {
  const safeBottom = doc.page.height - doc.page.margins.bottom;

  if (doc.y + requiredHeight <= safeBottom) {
    return;
  }

  doc.addPage();
  drawWatermark(doc, fontProfile, fontProfile.hasCjk ? 'TrustSign 防伪存证' : 'TrustSign Proof');
}

function parseSignatureImageBuffer(dataUrl) {
  if (!dataUrl || typeof dataUrl !== 'string') {
    return null;
  }

  const matched = dataUrl.match(/^data:image\/(png|jpeg|jpg);base64,(.+)$/i);

  if (!matched) {
    return null;
  }

  try {
    return Buffer.from(matched[2], 'base64');
  } catch (error) {
    return null;
  }
}

function renderHandwrittenSignature(doc, fontProfile, signatureRecord, labelText) {
  const imageBuffer = parseSignatureImageBuffer(signatureRecord?.handwrittenSignatureImage);

  if (!imageBuffer) {
    applyFont(doc, fontProfile, 'regular', 10, '#64748B');
    doc.text(labelText);
    return;
  }

  ensureVerticalSpace(doc, fontProfile, 110);
  applyFont(doc, fontProfile, 'bold', 10, '#334155');
  doc.text(labelText.replace('未附加', ''));

  const imageX = doc.x;
  const imageY = doc.y + 6;

  doc.save();
  doc.roundedRect(imageX, imageY, 190, 78, 10);
  doc.lineWidth(1);
  doc.strokeColor('#CBD5E1');
  doc.stroke();
  doc.restore();

  doc.image(imageBuffer, imageX + 8, imageY + 8, {
    fit: [174, 62],
    align: 'center',
    valign: 'center'
  });
  doc.y = imageY + 88;
}

async function generateContractCertificatePdf(contract) {
  if (!contract || contract.status !== 'ONCHAIN') {
    throw createServiceError('只有已上链合同才能生成 PDF 防伪证书。', 400);
  }

  const plainContract = typeof contract.get === 'function'
    ? contract.get({ plain: true })
    : contract;
  const fontProfile = resolveFontProfile();
  const labels = fontProfile.hasCjk
    ? {
        title: 'TrustSign 电子合同防伪存证证书',
        subtitle: '本证书用于证明该电子合同已完成数字签署并已真实写入本地 Ganache 区块链。',
        baseInfo: '一、合同基础信息',
        signingInfo: '二、签署记录',
        onChainInfo: '三、链上存证信息',
        contractNo: '合同编号',
        contractTitle: '合同标题',
        creator: '发起人',
        status: '当前状态',
        createdAt: '创建时间',
        onChainAt: '上链时间',
        hash: 'SHA-256 摘要',
        noSignature: '暂无签署记录。',
        signer: '签署方',
        account: '账号',
        displayName: '显示名',
        signStatus: '签署状态',
        signTime: '签署时间',
        signAlgorithm: 'RSA 签名算法',
        signHash: '签名摘要',
        handSignEmpty: '手写签名：未附加',
        handSignLabel: '手写签名：',
        signed: '已签署',
        unsigned: '未签署',
        chainPlatform: '链上平台',
        txHash: '交易哈希 TX Hash',
        blockNumber: '区块高度',
        blockHash: '区块哈希',
        blockTime: '链上时间',
        anchoredHash: '链上存证摘要',
        footer: '说明：本 PDF 证书由 TrustSign 系统动态生成，背景水印与链上交易哈希共同构成可视化防伪依据。'
      }
    : {
        title: 'TrustSign Electronic Contract Certificate',
        subtitle: 'This PDF proves the contract was digitally signed and anchored to a local Ganache blockchain.',
        baseInfo: 'I. Contract Information',
        signingInfo: 'II. Signature Records',
        onChainInfo: 'III. Blockchain Record',
        contractNo: 'Contract No.',
        contractTitle: 'Title',
        creator: 'Creator',
        status: 'Status',
        createdAt: 'Created At',
        onChainAt: 'Anchored At',
        hash: 'SHA-256 Hash',
        noSignature: 'No signature records available.',
        signer: 'Signer',
        account: 'Account',
        displayName: 'Display Name',
        signStatus: 'Status',
        signTime: 'Signed At',
        signAlgorithm: 'RSA Algorithm',
        signHash: 'Signed Hash',
        handSignEmpty: 'Handwritten Signature: not attached',
        handSignLabel: 'Handwritten Signature:',
        signed: 'Signed',
        unsigned: 'Pending',
        chainPlatform: 'Anchor Platform',
        txHash: 'TX Hash',
        blockNumber: 'Block Number',
        blockHash: 'Block Hash',
        blockTime: 'Block Time',
        anchoredHash: 'Anchored Hash',
        footer: 'This PDF was generated by TrustSign. The watermark and on-chain hash together provide visible anti-counterfeit evidence.'
      };

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 50,
      info: {
        Title: `TrustSign 防伪证书 - ${plainContract.contractNo}`,
        Author: 'TrustSign',
        Subject: 'Electronic Contract Anti-Counterfeit Certificate'
      }
    });

    const chunks = [];

    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('error', reject);
    doc.on('end', () => {
      resolve({
        fileName: buildFileName(plainContract),
        buffer: Buffer.concat(chunks)
      });
    });

    drawWatermark(doc, fontProfile, fontProfile.hasCjk ? 'TrustSign 防伪存证' : 'TrustSign Proof');

    applyFont(doc, fontProfile, 'bold', 22, '#0F172A');
    doc.text(labels.title, {
      align: 'center'
    });
    doc.moveDown(0.5);
    applyFont(doc, fontProfile, 'regular', 11, '#475569');
    doc.text(labels.subtitle, {
      align: 'center'
    });

    doc.moveDown(1.5);
    applyFont(doc, fontProfile, 'bold', 14, '#111827');
    doc.text(labels.baseInfo);
    doc.moveDown(0.6);
    writeKeyValue(doc, fontProfile, labels.contractNo, plainContract.contractNo);
    writeKeyValue(doc, fontProfile, labels.contractTitle, plainContract.title);
    writeKeyValue(doc, fontProfile, labels.creator, plainContract.creatorUserId);
    writeKeyValue(doc, fontProfile, labels.status, plainContract.status);
    writeKeyValue(doc, fontProfile, labels.createdAt, formatDateTime(plainContract.createdAt));
    writeKeyValue(doc, fontProfile, labels.onChainAt, formatDateTime(plainContract.onChainAt));
    writeKeyValue(doc, fontProfile, labels.hash, plainContract.latestHash);

    ensureVerticalSpace(doc, fontProfile, 180);
    doc.moveDown(1.2);
    applyFont(doc, fontProfile, 'bold', 14, '#111827');
    doc.text(labels.signingInfo);
    doc.moveDown(0.6);

    const signatories = Array.isArray(plainContract.signatories) ? plainContract.signatories : [];
    const signatures = Array.isArray(plainContract.signatures) ? plainContract.signatures : [];

    if (signatories.length === 0) {
      applyFont(doc, fontProfile, 'regular', 11, '#64748B');
      doc.text(labels.noSignature);
    } else {
      signatories.forEach((signatory, index) => {
        const signatureRecord = signatures.find((item) => item.signerUserId === signatory.userId);
        ensureVerticalSpace(doc, fontProfile, signatureRecord?.handwrittenSignatureImage ? 220 : 135);
        applyFont(doc, fontProfile, 'bold', 11, '#1E293B');
        doc.text(`${labels.signer} ${index + 1}`);
        applyFont(doc, fontProfile, 'regular', 11, '#334155');
        doc.text(`${labels.account}：${signatory.userId}`);
        doc.text(`${labels.displayName}：${signatory.displayName || '暂无'}`);
        doc.text(`${labels.signStatus}：${signatory.hasSigned ? labels.signed : labels.unsigned}`);
        doc.text(`${labels.signTime}：${formatDateTime(signatory.signedAt)}`);
        doc.text(`${labels.signAlgorithm}：${signatureRecord?.signatureAlgorithm || plainContract.signatureAlgorithm || 'RSA-SHA256'}`);
        doc.text(`${labels.signHash}：${signatureRecord?.signedPayloadHash || plainContract.latestHash}`);
        renderHandwrittenSignature(doc, fontProfile, signatureRecord, signatureRecord?.handwrittenSignatureImage ? labels.handSignLabel : labels.handSignEmpty);
        doc.moveDown(0.6);
      });
    }

    ensureVerticalSpace(doc, fontProfile, 140);
    doc.moveDown(0.8);
    applyFont(doc, fontProfile, 'bold', 14, '#111827');
    doc.text(labels.onChainInfo);
    doc.moveDown(0.6);

    const chainRecord = plainContract.onChainRecord || {};
    writeKeyValue(doc, fontProfile, labels.chainPlatform, chainRecord.anchorPlatform || 'Ganache');
    writeKeyValue(doc, fontProfile, labels.txHash, chainRecord.txHash || '暂无');
    writeKeyValue(doc, fontProfile, labels.blockNumber, chainRecord.blockNumber ?? '暂无');
    writeKeyValue(doc, fontProfile, labels.blockHash, chainRecord.blockHash || '暂无');
    writeKeyValue(doc, fontProfile, labels.blockTime, formatDateTime(chainRecord.blockTime || chainRecord.anchoredAt));
    writeKeyValue(doc, fontProfile, labels.anchoredHash, chainRecord.anchoredHash || plainContract.latestHash);

    doc.moveDown(1.2);
    applyFont(doc, fontProfile, fontProfile.hasCjk ? 'regular' : 'italic', 10, '#64748B');
    doc.text(labels.footer, {
      align: 'center'
    });

    doc.end();
  });
}

module.exports = {
  generateContractCertificatePdf
};
