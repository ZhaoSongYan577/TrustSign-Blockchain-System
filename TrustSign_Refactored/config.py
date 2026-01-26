import os


class Config:
    SECRET_KEY = os.environ.get('SECRET_KEY') or 'trustsign-secret-key-2026'
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    # 自动识别操作系统，解决 Ganache 地址差异 (Win/Mac)
    GANACHE_URL = "http://127.0.0.1:7545"


class DevelopmentConfig(Config):
    DEBUG = True
    # [ACTION REQUIRED] 请替换下方的 password 为你本地 MySQL 的真实密码
    # 格式: mysql+pymysql://用户名:密码@地址:端口/数据库名
    SQLALCHEMY_DATABASE_URI = 'mysql+pymysql://root1:123456@127.0.0.1:3306/trustsign_db'


class ProductionConfig(Config):
    DEBUG = False
    SQLALCHEMY_DATABASE_URI = os.environ.get('DATABASE_URL')


config = {
    'development': DevelopmentConfig,
    'default': DevelopmentConfig
}