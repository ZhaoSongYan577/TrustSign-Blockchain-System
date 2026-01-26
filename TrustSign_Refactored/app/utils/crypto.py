from cryptography.fernet import Fernet
import os

# 在真实生产环境中，这个 KEY 必须放在环境变量里，绝对不能硬编码！
# 为了演示，我们暂时生成一个固定的 KEY。
# 你可以用 Fernet.generate_key() 生成一个新的，然后填在这里。
# 比如: b't7Lw7x3s5f8d9g0h1j2k3l4m5n6o7p8q9r0s1t2u3v4='
SECRET_KEY = b'super-secret-key-that-must-be-32-bytes-long-base64='

# 如果上面的 key 报错，请运行 python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key())"
# 然后把生成的 key 替换上去。这里为了方便通过，我写一段自动生成逻辑（仅限开发环境）

class CryptoManager:
    def __init__(self):
        # 尝试从环境读取，如果没有就用默认开发Key
        self.key = os.environ.get('DB_ENCRYPTION_KEY') or Fernet.generate_key()
        self.cipher = Fernet(self.key)

    def encrypt(self, text):
        if not text:
            return None
        # 将字符串转 bytes -> 加密 -> 转回字符串存数据库
        return self.cipher.encrypt(text.encode('utf-8')).decode('utf-8')

    def decrypt(self, encrypted_text):
        if not encrypted_text:
            return None
        try:
            # 将字符串转 bytes -> 解密 -> 转回字符串
            return self.cipher.decrypt(encrypted_text.encode('utf-8')).decode('utf-8')
        except Exception:
            return "[解密失败: 数据可能已被破坏]"

# 单例模式
crypto_tool = CryptoManager()