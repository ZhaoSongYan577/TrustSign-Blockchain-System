from flask import Flask
from flask_sqlalchemy import SQLAlchemy
from flask_cors import CORS
from config import config

# 实例化数据库插件
db = SQLAlchemy()


def create_app(config_name='default'):
    app = Flask(__name__)
    app.config.from_object(config[config_name])

    # 初始化数据库
    db.init_app(app)

    # 启用跨域支持 (允许 Vue 前端访问)
    CORS(app, resources={r"/api/*": {"origins": "*"}})

    # ----------------------------------------------------
    # 注册蓝图 (Blueprints) - 这里是系统的路由总入口
    # ----------------------------------------------------

    # 1. 注册 Main 蓝图 (基础状态检查)
    from .routes.main import main as main_blueprint
    app.register_blueprint(main_blueprint, url_prefix='/api')

    # 2. 注册 Auth 蓝图 (登录、注册、区块链绑定)
    from .routes.auth import auth as auth_blueprint
    app.register_blueprint(auth_blueprint, url_prefix='/api/auth')

    # 3. 👇 新增：注册 Contracts 蓝图 (合同管理)
    from .routes.contracts import contracts as contracts_blueprint
    app.register_blueprint(contracts_blueprint, url_prefix='/api/contracts')

    from .routes.social import social as social_blueprint
    app.register_blueprint(social_blueprint, url_prefix='/api/social')

    # ... 其他蓝图注册 ...
    from .routes.admin import admin as admin_blueprint
    app.register_blueprint(admin_blueprint, url_prefix='/api/admin')
    # ----------------------------------------------------
    # 数据库自动创建逻辑
    # ----------------------------------------------------
    with app.app_context():
        # 必须在 create_all 之前导入模型，否则无法创建表
        from . import models
        db.create_all()
        print(f">>> [System] Connected to MySQL: {app.config['SQLALCHEMY_DATABASE_URI']}")

    return app