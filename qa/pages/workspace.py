from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as ec
from selenium.webdriver.support.ui import WebDriverWait


class WorkspacePage:
    def __init__(self, browser):
        self.browser = browser
        self.wait = WebDriverWait(browser, 15)
        self.wait.until(ec.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="page-title"]')))

    def navigate(self, title):
        self.wait.until(ec.element_to_be_clickable((By.XPATH, f'//nav//button[normalize-space(.)="{title}"]'))).click()
        self.wait.until(ec.text_to_be_present_in_element((By.CSS_SELECTOR, '[data-testid="page-title"]'), title))

    def open_product(self):
        self.wait.until(ec.element_to_be_clickable((By.CSS_SELECTOR, '[data-testid="record-add"]'))).click()
        return self.wait.until(ec.visibility_of_element_located((By.CSS_SELECTOR, '[role="dialog"]')))
