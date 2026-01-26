import sys
import os

# print debug info immediately to confirm script execution
print(">>> [Step 1] run.py script has started execution...")

# 确保项目根目录在 sys.path 中，解决模块找不到的问题
current_path = os.path.dirname(os.path.abspath(__file__))
sys.path.append(current_path)
print(f">>> [Step 2] Current working directory: {os.getcwd()}")
print(f">>> [Step 3] Added to sys.path: {current_path}")

try:
    from app import create_app, db
    print(">>> [Step 4] Successfully imported 'create_app' and 'db' from 'app' package.")
except ImportError as e:
    print(f">>> [ERROR] Failed to import app: {e}")
    print(">>> [Hint] Make sure your 'app/__init__.py' exists and is correct.")
    sys.exit(1)

# 创建应用实例
app = create_app('default')

if __name__ == '__main__':
    print(">>> [Step 5] Server is starting on http://127.0.0.1:5000 ...")
    # debug=True 允许代码修改后自动重载，并显示详细错误页
    app.run(host='127.0.0.1', port=5000, debug=True)