import os
import requests
import matplotlib.pyplot as plt
import matplotlib.dates as mdates
from datetime import datetime, timedelta

# Configurations
GITHUB_TOKEN = os.environ["GITHUB_TOKEN"]
OWNER = "Departamento-de-Engenharia-Informatica"
REPO = "LEI-SEM5-PI-2025-26-3DI-01"

SPRINT_FILE = os.path.join(os.path.dirname(__file__), "sprint.txt")
OUTPUT_DIR = os.path.dirname(os.path.dirname(__file__))
OUTPUT_FILE = "burndown_"

headers = {"Authorization": f"token {GITHUB_TOKEN}"}

def read_sprint_info(filename):
    with open(filename, "r", encoding="utf-8") as f:
        lines = f.readlines()

    sprint_name = lines[0].strip()
    start_str = lines[1].split("-", 1)[1].strip()
    end_str = lines[2].split("-", 1)[1].strip()

    start_date = datetime.strptime(start_str, "%d-%m-%Y").date()
    end_date = datetime.strptime(end_str, "%d-%m-%Y").date()

    return sprint_name, start_date, end_date

def fetch_issues(owner, repo):
    issues = []
    page = 1
    while True:
        url = f"https://api.github.com/repos/{owner}/{repo}/issues"
        params = {"state": "all", "per_page": 100, "page": page}
        r = requests.get(url, headers=headers, params=params)
        data = r.json()

        if not data or "message" in data:
            break

        issues.extend(data)
        page += 1
    return issues

def has_recent_activity(issues, hours=24):
    """Check if there were issues closed in the last X hours"""
    from datetime import timezone
    cutoff_time = datetime.now(timezone.utc) - timedelta(hours=hours)

    for issue in issues:
        if issue.get("closed_at"):
            closed_time = datetime.fromisoformat(issue["closed_at"].replace("Z", "+00:00"))
            if closed_time >= cutoff_time:
                return True
    return False

def process_burndown(issues, start_date, end_date):
    """
    Filters issues that belong to the sprint:
    - excludes pull requests
    - includes issues with created_at <= end_date
    - excludes issues that were closed before start_date
    Only counts closures that occurred within the sprint as closures.
    """
    issues_in_sprint = []
    closed_dates = []

    for i in issues:
        # Skip pull requests
        if "pull_request" in i:
            continue
        # (no-op)
        if not i.get("created_at"):
            continue

        created_date = datetime.fromisoformat(i["created_at"].replace("Z", "+00:00")).date()
        closed_date = None
        if i.get("closed_at"):
            closed_date = datetime.fromisoformat(i["closed_at"].replace("Z", "+00:00")).date()

        # Include if created before or during the sprint and not closed before the sprint
        if created_date <= end_date and (closed_date is None or closed_date >= start_date):
            issues_in_sprint.append(i)
            # Only consider closures that happened during the sprint
            if closed_date and start_date <= closed_date <= end_date:
                closed_dates.append(closed_date)

    closed_dates.sort()
    total = len(issues_in_sprint)
    return closed_dates, total

def generate_workdays(start, end):
    """Generates a list of working days between start and end"""
    days = []
    current = start
    while current <= end:
        if current.weekday() < 5:  # 0=monday, 6=sunday
            days.append(current)
        current += timedelta(days=1)
    return days

def plot_and_save(dates_closed, total, sprint_name, start_date, end_date, out_dir, out_file):
    os.makedirs(out_dir, exist_ok=True)

    # --- Ideal Line ---
    workdays = generate_workdays(start_date, end_date)
    all_days = [start_date + timedelta(days=i) for i in range((end_date - start_date).days + 1)]
    ideal_y = []
    remaining = total
    decrement = total / len(workdays) if workdays else 0
    for day in all_days:
        if day.weekday() < 5:  # working day
            remaining -= decrement
        ideal_y.append(max(0, remaining))

    # --- Actual Line ---
    actual_y = []
    remaining_actual = total
    idx = 0
    for day in all_days:
        while idx < len(dates_closed) and dates_closed[idx] <= day:
            remaining_actual -= 1
            idx += 1
        actual_y.append(max(0, remaining_actual))

    # --- Plot ---
    plt.figure(figsize=(12, 8))
    plt.plot(all_days, ideal_y, "k--", linewidth=2, label="Ideal")
    plt.plot(all_days, actual_y, "b-", marker="o", linewidth=2, markersize=4, label="Actual")

    plt.title(f"Burndown Chart - {sprint_name}\nInitial Scope: {total} issues", fontsize=14, fontweight='bold')
    plt.xlabel("Date", fontsize=12)
    plt.ylabel("Remaining Issues", fontsize=12)
    plt.grid(True, alpha=0.3)
    plt.legend(fontsize=10)

    # X-axis formatting: show day by day
    plt.gca().xaxis.set_major_locator(mdates.DayLocator(interval=1))
    plt.gca().xaxis.set_major_formatter(mdates.DateFormatter("%d/%m"))
    plt.gcf().autofmt_xdate()

    # Limit Y axis to start at 0
    plt.ylim(bottom=0)

    # Add extra information
    final_remaining = actual_y[-1] if actual_y else total
    completion_rate = ((total - final_remaining) / total * 100) if total > 0 else 0

    info_text = f"Completion Rate: {completion_rate:.1f}%\nRemaining Issues: {final_remaining}"
    plt.text(0.02, 0.02, info_text, transform=plt.gca().transAxes,
             verticalalignment='bottom', bbox=dict(boxstyle='round', facecolor='wheat', alpha=0.8))

    out_path = os.path.join(out_dir, out_file)
    plt.savefig(out_path, bbox_inches="tight", dpi=300)
    plt.close()

if __name__ == "__main__":
    sprint_name, start_date, end_date = read_sprint_info(SPRINT_FILE)

    OUTPUT_DIR = os.path.join(OUTPUT_DIR, "docs", sprint_name.replace(" ", "_").replace("\uFEFF", "").strip())
    OUTPUT_FILE = OUTPUT_FILE + sprint_name.replace(" ", "_").replace("\uFEFF", "").lower() + ".png"

    issues = fetch_issues(OWNER, REPO)

    # Check for recent activity (last 24 hours)
    if not has_recent_activity(issues, hours=24):
        exit(0)

    dates_closed, total = process_burndown(issues, start_date, end_date)
    plot_and_save(dates_closed, total, sprint_name, start_date, end_date, OUTPUT_DIR, OUTPUT_FILE)
