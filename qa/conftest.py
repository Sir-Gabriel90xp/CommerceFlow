import os
import re
from pathlib import Path

import pytest
from selenium import webdriver
from selenium.webdriver.chrome.options import Options


def pytest_addoption(parser):
    parser.addoption("--visible", action="store_true", help="Show the browser while testing")


@pytest.fixture
def base_url():
    return os.getenv("CF_BASE_URL", "http://localhost:3000").rstrip("/")


@pytest.fixture
def browser(request, tmp_path):
    options = Options()
    if not request.config.getoption("--visible"):
        options.add_argument("--headless=new")
    options.add_argument("--window-size=1440,1000")
    options.add_experimental_option("prefs", {
        "download.default_directory": str(tmp_path.resolve()),
        "download.prompt_for_download": False,
    })
    driver = webdriver.Chrome(options=options)
    yield driver
    driver.quit()


@pytest.hookimpl(hookwrapper=True)
def pytest_runtest_makereport(item):
    outcome = yield
    report = outcome.get_result()
    driver = item.funcargs.get("browser")
    if driver and report.when == "call":
        directory = Path(__file__).parent / "reports" / "screenshots"
        directory.mkdir(parents=True, exist_ok=True)
        filename = re.sub(r"[^\w.-]+", "-", item.name).rstrip(".-") + ".png"
        if driver.save_screenshot(str(directory / filename)):
            report.sections.append(("Captura", str(directory / filename)))
