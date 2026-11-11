Feature: Upgrade postcss from 8.4.31 to 8.5.23 in parkingapp-ui/package-lock.json

  Scenario: postcss resolved to 8.5.23 in package-lock.json
    Given the parkingapp-ui package-lock.json exists
    When the postcss resolved version is inspected
    Then the postcss resolved version is 8.5.23

  Scenario: UI app serves HTML after the upgrade
    Given the app is running on port 6417
    When a GET request is made to the root page
    Then the response status is 200 and contains HTML markup
