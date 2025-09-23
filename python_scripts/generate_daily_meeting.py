import os
import base64
import requests
from datetime import datetime

# Configurations
GITHUB_TOKEN = os.environ["GITHUB_TOKEN"]
OWNER = "Departamento-de-Engenharia-Informatica"
REPO = "LEI-SEM5-PI-2025-26-3DI-01.wiki"
API_URL = f"https://api.github.com/repos/{OWNER}/{REPO}/contents/"

# Path to template
input_file = os.path.join(os.path.dirname(__file__), "Daily Meeting.md")

# Output file
today = datetime.now().strftime("%d-%m-%Y")
output_file = f"Daily Meeting - {today}.md"

def read_template():
    with open(input_file, "r", encoding="utf-8") as f:
        return f.read()

def push_to_wiki(filename, content):
    url = API_URL + filename
    headers = {
        "Authorization": f"token {GITHUB_TOKEN}",
        "Accept": "application/vnd.github+json"
    }

    # Check if file exists to get the SHA
    response = requests.get(url, headers=headers)
    if response.status_code == 200:
        sha = response.json()["sha"]
    else:
        sha = None

    data = {
        "message": f"Add daily meeting {today}",
        "content": base64.b64encode(content.encode()).decode(),
        "branch": "main"
    }
    if sha:
        data["sha"] = sha

    r = requests.put(url, headers=headers, json=data)

def main():
    template_content = read_template()
    push_to_wiki(output_file, template_content)

if __name__ == "__main__":
    main()
