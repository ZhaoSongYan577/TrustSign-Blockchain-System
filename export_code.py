import os

# 需要读取的文件后缀
TARGET_EXTENSIONS = {'.py', '.vue', '.js', '.html', '.css'}

# 需要忽略的文件夹
IGNORE_DIRS = {
    '.git', '.venv', 'venv', '__pycache__', 'node_modules',
    'dist', '.idea', '.vscode', 'instance', 'migrations'
}

# 需要忽略的具体文件
IGNORE_FILES = {
    'package-lock.json', 'yarn.lock', 'export_code.py', 'contract_system.db'
}


def export_project(output_file="all_code.txt"):
    root_dir = os.getcwd()

    with open(output_file, 'w', encoding='utf-8') as outfile:
        # 写入项目结构树
        outfile.write("=== PROJECT STRUCTURE ===\n")
        for root, dirs, files in os.walk(root_dir):
            # 过滤文件夹
            dirs[:] = [d for d in dirs if d not in IGNORE_DIRS]

            level = root.replace(root_dir, '').count(os.sep)
            indent = ' ' * 4 * (level)
            outfile.write(f"{indent}{os.path.basename(root)}/\n")
            subindent = ' ' * 4 * (level + 1)
            for f in files:
                if f not in IGNORE_FILES:
                    outfile.write(f"{subindent}{f}\n")

        outfile.write("\n\n=== FILE CONTENTS ===\n")

        # 写入文件内容
        for root, dirs, files in os.walk(root_dir):
            dirs[:] = [d for d in dirs if d not in IGNORE_DIRS]

            for file in files:
                if file in IGNORE_FILES:
                    continue

                _, ext = os.path.splitext(file)
                if ext in TARGET_EXTENSIONS:
                    file_path = os.path.join(root, file)
                    rel_path = os.path.relpath(file_path, root_dir)

                    outfile.write(f"\n\n{'=' * 20} START: {rel_path} {'=' * 20}\n")
                    try:
                        with open(file_path, 'r', encoding='utf-8') as f:
                            outfile.write(f.read())
                    except Exception as e:
                        outfile.write(f"Error reading file: {e}")
                    outfile.write(f"\n{'=' * 20} END: {rel_path} {'=' * 20}\n")

    print(f"✅ 所有代码已导出到: {os.path.join(root_dir, output_file)}")
    print("请把这个文件发送给我。")


if __name__ == '__main__':
    export_project()