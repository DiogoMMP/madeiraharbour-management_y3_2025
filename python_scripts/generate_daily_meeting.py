import os
from datetime import datetime

# Path to input template
input_file = os.path.join(os.path.dirname(__file__), "Daily Meeting.md")

# Format today's date
today = datetime.now().strftime("%d-%m-%Y")
output_file = f"Daily Meeting - {today}.md"

# Wiki Folder
WIKI_FOLDER = os.environ.get("WIKI_FOLDER", "wiki")  # default 'wiki'

def generate_daily():
    # Read the Template
    with open(input_file, "r", encoding="utf-8") as f:
        content = f.read()
        template_content = f"# Daily Meeting - {today}\n\n" + content

    # Wiki Path
    output_path = os.path.join(WIKI_FOLDER, output_file)
    with open(output_path, "w", encoding="utf-8") as f:
        f.write(template_content)

if __name__ == "__main__":
    generate_daily()
