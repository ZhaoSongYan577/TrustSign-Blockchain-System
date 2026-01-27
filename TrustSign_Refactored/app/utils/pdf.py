import hashlib
import os
from xhtml2pdf import pisa
from io import BytesIO
from datetime import datetime
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
import logging

# 配置日志
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# 🌍 注册中文字体 (防止中文乱码)
FONT_NAME = "Helvetica"  # 默认英文保底
try:
    # 优先寻找项目自带字体 (建议你放一个 simhei.ttf 到 app/static/fonts/)
    project_font = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'static', 'fonts', 'simhei.ttf')
    # 其次寻找 Windows 系统字体
    win_font = "C:\\Windows\\Fonts\\simhei.ttf"

    font_path = None
    if os.path.exists(project_font):
        font_path = project_font
    elif os.path.exists(win_font):
        font_path = win_font

    if font_path:
        pdfmetrics.registerFont(TTFont('SimHei', font_path))
        FONT_NAME = "SimHei"
        logger.info(f"Loaded font from: {font_path}")
    else:
        logger.warning("No Chinese font found! PDF might show squares.")

except Exception as e:
    logger.error(f"Font loading failed: {e}")


def generate_pdf(content, title, party_a_img, party_b_img, party_a_name, party_b_name):
    """
    生成带有双人电子签名的正式合同 PDF
    """
    try:
        gen_time = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

        # 构建 HTML
        html_template = f"""
        <html>
        <head>
            <meta charset="utf-8">
            <style>
                @page {{ size: A4; margin: 2.5cm; }}
                body {{ 
                    font-family: '{FONT_NAME}', sans-serif; 
                    line-height: 1.6; 
                    color: #333; 
                }}
                .header {{ text-align: center; border-bottom: 2px solid #333; padding-bottom: 15px; margin-bottom: 30px; }}
                .title {{ font-size: 26px; font-weight: bold; margin-top: 10px; }}
                .content {{ min-height: 500px; text-align: justify; font-size: 14px; }}
                .sign-table {{ width: 100%; border: none; margin-top: 50px; }}
                .sign-cell {{ width: 50%; vertical-align: top; padding: 10px; }}
                .sign-img {{ width: 140px; height: 80px; object-fit: contain; border-bottom: 1px solid #eee; }}
                .footer {{ position: fixed; bottom: 0; left: 0; right: 0; text-align: center; font-size: 9px; color: #aaa; border-top: 1px solid #eee; padding-top: 10px; }}
            </style>
        </head>
        <body>
            <div class="header">
                <div class="title">{title}</div>
                <div>TrustSign 区块链可信合约</div>
            </div>

            <div class="content">
                {content}
            </div>

            <table class="sign-table">
                <tr>
                    <td class="sign-cell">
                        <div><b>甲方签署：{party_a_name}</b></div>
                        <div>
                            {f'<img src="{party_a_img}" class="sign-img" />' if party_a_img else '待签署'}
                        </div>
                        <div style="font-size:10px; color:#999">时间: {gen_time}</div>
                    </td>
                    <td class="sign-cell" style="text-align: right;">
                        <div><b>乙方签署：{party_b_name}</b></div>
                        <div>
                            {f'<img src="{party_b_img}" class="sign-img" />' if party_b_img else '待签署'}
                        </div>
                        <div style="font-size:10px; color:#999">时间: {gen_time}</div>
                    </td>
                </tr>
            </table>

            <div class="footer">
                <p>Document ID: {hashlib.md5(title.encode()).hexdigest().upper()}</p>
            </div>
        </body>
        </html>
        """

        pdf_buffer = BytesIO()
        pisa_status = pisa.CreatePDF(html_template, dest=pdf_buffer, encoding='utf-8')

        if pisa_status.err:
            logger.error(f"PDF generation error: {pisa_status.err}")
            return None, None

        pdf_bytes = pdf_buffer.getvalue()
        pdf_hash = hashlib.sha256(pdf_bytes).hexdigest()
        return pdf_bytes, pdf_hash

    except Exception as e:
        logger.error(f"PDF Create Exception: {e}")
        # 返回空而不是崩溃，让上层处理
        return None, None