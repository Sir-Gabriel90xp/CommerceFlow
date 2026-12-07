import os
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
def browser(request):
    options = Options()
    if not request.config.getoption("--visible"):
        options.add_argument("--headless=new")
    options.add_argument("--window-size=1440,1000")
    driver = webdriver.Chrome(options=options)
    yield driver
    driver.quit()


@pytest.hookimpl(hookwrapper=True)
def pytest_runtest_makereport(item, call):
    outcome = yield
    report = outcome.get_result()
    driver = item.funcargs.get("browser")
    if driver and report.when == "call":
        directory = Path(__file__).parent / "reports" / "screenshots"
        directory.mkdir(parents=True, exist_ok=True)
        filename = item.name.replace("[", "-").replace("]", "") + ".png"
        driver.save_screenshot(str(directory / filename))
        report.sections.append(("Captura", str(directory / filename)))
