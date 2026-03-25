/**
 * TrustSign 合同控制器
 *
 * 阶段十新增：
 * - rejectContract：定向签署人可执行拒签/退回
 */

const contractService = require('../services/contract.service');

async function createContract(req, res, next) {
  try {
    const contract = await contractService.createContract(req.body, req.user);

    res.status(201).json({
      success: true,
      message: '合同草稿创建成功。',
      data: contract
    });
  } catch (error) {
    next(error);
  }
}

async function listContracts(req, res, next) {
  try {
    const contracts = await contractService.listContracts(req.query, req.user);

    res.status(200).json({
      success: true,
      message: '合同列表获取成功。',
      data: contracts
    });
  } catch (error) {
    next(error);
  }
}

async function getContractById(req, res, next) {
  try {
    const contract = await contractService.getContractById(req.params.contractId, req.user);

    res.status(200).json({
      success: true,
      message: '合同详情获取成功。',
      data: contract
    });
  } catch (error) {
    next(error);
  }
}

async function submitContractForSign(req, res, next) {
  try {
    const contract = await contractService.submitContractForSign(
      req.params.contractId,
      req.user
    );

    res.status(200).json({
      success: true,
      message: '合同已提交，进入待签署状态。',
      data: contract
    });
  } catch (error) {
    next(error);
  }
}

async function signContract(req, res, next) {
  try {
    const contract = await contractService.signContract(
      req.params.contractId,
      req.body,
      req.user
    );

    res.status(200).json({
      success: true,
      message: '合同签署成功。',
      data: contract
    });
  } catch (error) {
    next(error);
  }
}

async function rejectContract(req, res, next) {
  try {
    const contract = await contractService.rejectContract(
      req.params.contractId,
      req.body,
      req.user
    );

    res.status(200).json({
      success: true,
      message: '合同已被签署方拒签/退回。',
      data: contract
    });
  } catch (error) {
    next(error);
  }
}

async function anchorContractOnChain(req, res, next) {
  try {
    const contract = await contractService.anchorContractOnChain(
      req.params.contractId,
      req.body,
      req.user
    );

    res.status(200).json({
      success: true,
      message: '合同哈希已真实写入 Ganache 链上。',
      data: contract
    });
  } catch (error) {
    next(error);
  }
}

async function revokeContract(req, res, next) {
  try {
    const contract = await contractService.revokeContract(
      req.params.contractId,
      req.body,
      req.user
    );

    res.status(200).json({
      success: true,
      message: '合同已撤销。',
      data: contract
    });
  } catch (error) {
    next(error);
  }
}

async function terminateContract(req, res, next) {
  try {
    const contract = await contractService.terminateContract(
      req.params.contractId,
      req.body,
      req.user
    );

    res.status(200).json({
      success: true,
      message: '合同已终止。',
      data: contract
    });
  } catch (error) {
    next(error);
  }
}

async function fulfillContract(req, res, next) {
  try {
    const contract = await contractService.fulfillContract(
      req.params.contractId,
      req.body,
      req.user
    );

    res.status(200).json({
      success: true,
      message: '合同已标记为履约完成。',
      data: contract
    });
  } catch (error) {
    next(error);
  }
}

async function verifyContractIntegrity(req, res, next) {
  try {
    const result = await contractService.verifyContractIntegrity(
      req.params.contractId,
      req.body
    );

    res.status(200).json({
      success: true,
      message: '防篡改校验已完成。',
      data: result
    });
  } catch (error) {
    next(error);
  }
}

async function downloadContractCertificate(req, res, next) {
  try {
    const { fileName, buffer } = await contractService.downloadContractCertificate(
      req.params.contractId,
      req.user
    );

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(fileName)}"`);
    res.status(200).send(buffer);
  } catch (error) {
    next(error);
  }
}

module.exports = {
  createContract,
  listContracts,
  getContractById,
  submitContractForSign,
  signContract,
  rejectContract,
  anchorContractOnChain,
  revokeContract,
  terminateContract,
  fulfillContract,
  verifyContractIntegrity,
  downloadContractCertificate
};
