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
    """Search all issues in the repository"""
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

def filter_sprint_issues(issues, start_date, end_date, sprint_name):
    """
    Filter issues relevant to the sprint based on:
        1. Milestone corresponding to the sprint
        2. Issues created before or during the sprint
        3. Issues that were open at the start of the sprint or were closed during it
    """
    sprint_issues = []

    for issue in issues:
        # Skip pull requests (GitHub API returns PRs along with issues)
        if 'pull_request' in issue:
            continue

        created_date = datetime.fromisoformat(issue["created_at"].replace("Z", "+00:00")).date()

        # Criterion 1: Check if there is a sprint milestone
        has_sprint_milestone = False
        if issue.get("milestone") and issue["milestone"].get("title"):
            milestone_title = issue["milestone"]["title"].lower()
            sprint_name_lower = sprint_name.lower()
            if sprint_name_lower in milestone_title or milestone_title in sprint_name_lower:
                has_sprint_milestone = True

        # Criterion 2: Issues that existed at the start of the sprint or were created during it
        is_in_sprint_period = created_date <= end_date

        # If there is a sprint milestone, include it automatically
        if has_sprint_milestone:
            sprint_issues.append(issue)
        # Otherwise, apply stricter filters
        elif is_in_sprint_period:
            # Issue created before the sprint - only include if it was still open at the start
            if created_date < start_date:
                if issue.get("closed_at"):
                    closed_date = datetime.fromisoformat(issue["closed_at"].replace("Z", "+00:00")).date()
                    # If it was closed before the sprint, do not include it.
                    if closed_date < start_date:
                        continue
                sprint_issues.append(issue)
            # Issue created during the sprint
            elif start_date <= created_date <= end_date:
                sprint_issues.append(issue)

    return sprint_issues

def calculate_sprint_scope(sprint_issues, start_date):
    """
    Calculates the initial scope of the sprint (issues that existed at the beginning)
    """
    initial_scope = 0
    scope_issues = []

    for issue in sprint_issues:
        created_date = datetime.fromisoformat(issue["created_at"].replace("Z", "+00:00")).date()

        # Issues that existed at the start of the sprint
        if created_date < start_date:
            # Check that it was not closed before the sprint
            if issue.get("closed_at"):
                closed_date = datetime.fromisoformat(issue["closed_at"].replace("Z", "+00:00")).date()
                if closed_date >= start_date:  # Closed during or after the sprint
                    initial_scope += 1
                    scope_issues.append(issue)
            else:  # Issue still open
                initial_scope += 1
                scope_issues.append(issue)
        # Issues created on the first day of the sprint also count towards the initial scope.
        elif created_date == start_date:
            initial_scope += 1
            scope_issues.append(issue)

    return initial_scope, scope_issues

def process_burndown(sprint_issues, start_date, end_date):
    """
    Processes data for the burndown chart
    Returns closing dates and initial scope
    """
    initial_scope, scope_issues = calculate_sprint_scope(sprint_issues, start_date)

    # Collect closing dates for scope issues + issues added during sprint
    closed_dates = []
    added_during_sprint = []  # Issues added during the sprint

    for issue in sprint_issues:
        created_date = datetime.fromisoformat(issue["created_at"].replace("Z", "+00:00")).date()

        if issue.get("closed_at"):
            closed_date = datetime.fromisoformat(issue["closed_at"].replace("Z", "+00:00")).date()

            # If it was closed during the sprint
            if start_date <= closed_date <= end_date:
                closed_dates.append(closed_date)

        # Issues added during the sprint (except for the first day)
        if start_date < created_date <= end_date:
            added_during_sprint.append((created_date, issue))

    closed_dates.sort()
    added_during_sprint.sort(key=lambda x: x[0])

    return closed_dates, added_during_sprint, initial_scope

def generate_workdays(start, end):
    """Generates a list of working days between start and end"""
    days = []
    current = start
    while current <= end:
        if current.weekday() < 5:  # 0=monday, 6=sunday
            days.append(current)
        current += timedelta(days=1)
    return days

def plot_and_save(closed_dates, added_during_sprint, initial_scope, sprint_name, start_date, end_date, out_dir, out_file):
    os.makedirs(out_dir, exist_ok=True)

    # Generate all days of the sprint
    all_days = [start_date + timedelta(days=i) for i in range((end_date - start_date).days + 1)]

    # --- Ideal line ---
    workdays = generate_workdays(start_date, end_date)
    ideal_y = []

    if workdays:
        daily_burn_rate = initial_scope / len(workdays)
        remaining_ideal = initial_scope

        for day in all_days:
            if day.weekday() < 5:  # workday
                remaining_ideal = max(0, remaining_ideal - daily_burn_rate)
            ideal_y.append(remaining_ideal)
    else:
        ideal_y = [initial_scope] * len(all_days)

    # --- Actual line ---
    actual_y = []
    remaining_actual = initial_scope
    closed_idx = 0
    added_idx = 0

    for day in all_days:
        # Add issues created on this day
        while added_idx < len(added_during_sprint) and added_during_sprint[added_idx][0] == day:
            remaining_actual += 1  # Scope increases
            added_idx += 1

        # Remove issues closed on this day
        while closed_idx < len(closed_dates) and closed_dates[closed_idx] == day:
            remaining_actual = max(0, remaining_actual - 1)
            closed_idx += 1

        actual_y.append(remaining_actual)

    # --- Plot ---
    plt.figure(figsize=(12, 8))
    plt.plot(all_days, ideal_y, "k--", linewidth=2, label="Ideal")
    plt.plot(all_days, actual_y, "b-", marker="o", linewidth=2, markersize=4, label="Actual")

    # Add horizontal line in initial scope
    plt.axhline(y=initial_scope, color='gray', linestyle=':', alpha=0.7, label=f'Initial Scope ({initial_scope} issues)')

    plt.title(f"Burndown Chart - {sprint_name}\nInitial Scope: {initial_scope} issues", fontsize=14, fontweight='bold')
    plt.xlabel("Date", fontsize=12)
    plt.ylabel("Remaining Issues", fontsize=12)
    plt.grid(True, alpha=0.3)
    plt.legend(fontsize=10)

    # X-axis formatting
    plt.gca().xaxis.set_major_locator(mdates.DayLocator(interval=2))
    plt.gca().xaxis.set_major_formatter(mdates.DateFormatter("%d/%m"))
    plt.gcf().autofmt_xdate()

    # Limit Y axis to start at 0
    plt.ylim(bottom=0)

    # Add extra information
    final_remaining = actual_y[-1] if actual_y else initial_scope
    completion_rate = ((initial_scope - final_remaining) / initial_scope * 100) if initial_scope > 0 else 0

    info_text = f"Completion Rate: {completion_rate:.1f}%\nRemaining Issues: {final_remaining}"
    plt.text(0.02, 0.98, info_text, transform=plt.gca().transAxes,
             verticalalignment='top', bbox=dict(boxstyle='round', facecolor='wheat', alpha=0.8))

    out_path = os.path.join(out_dir, out_file)
    plt.savefig(out_path, bbox_inches="tight", dpi=300)
    plt.close()

if __name__ == "__main__":
    try:
        sprint_name, start_date, end_date = read_sprint_info(SPRINT_FILE)

        OUTPUT_DIR = os.path.join(OUTPUT_DIR, "docs", sprint_name.replace(" ", "_").replace("\uFEFF", "").strip())
        OUTPUT_FILE = OUTPUT_FILE + sprint_name.replace(" ", "_").replace("\uFEFF", "").lower() + ".png"

        all_issues = fetch_issues(OWNER, REPO)

        sprint_issues = filter_sprint_issues(all_issues, start_date, end_date, sprint_name)

        closed_dates, added_during_sprint, initial_scope = process_burndown(sprint_issues, start_date, end_date)

        plot_and_save(closed_dates, added_during_sprint, initial_scope, sprint_name, start_date, end_date, OUTPUT_DIR, OUTPUT_FILE)

    except Exception as e:
        print(f"Error generating burndown chart: {e}")
        raise