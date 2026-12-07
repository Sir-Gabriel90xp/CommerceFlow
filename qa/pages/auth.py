from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as ec
from selenium.webdriver.support.ui import WebDriverWait


class AuthPage:
    def __init__(self, browser, url):
        self.browser = browser
        browser.get(url)
        self.wait = WebDriverWait(browser, 15)
        self.wait.until(ec.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="auth-form"]')))

    def field(self, name):
        return self.browser.find_element(By.CSS_SELECTOR, f'[data-testid="auth-{name}"]')

    def button(self, text):
        return self.wait.until(ec.element_to_be_clickable((By.XPATH, f'//button[normalize-space(.)="{text}"]')))

    def login(self, email, password):
        self.field("email").send_keys(email)
        self.field("password").send_keys(password)
        self.field("submit").click()
