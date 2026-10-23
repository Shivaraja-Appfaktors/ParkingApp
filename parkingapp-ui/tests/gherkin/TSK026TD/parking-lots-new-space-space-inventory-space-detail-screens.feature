Feature: Frontend: Parking Lots, New Space, Space Inventory, Space Detail screens

  Scenario: Parking Lots page is accessible
    Given the app is serving on port 6417
    When a GET request is made to the parking-lots route
    Then the response is 200 and the page contains "Parking Lots"

  Scenario: New Space page is accessible
    Given the app is serving on port 6417
    When a GET request is made to the new-space route
    Then the response is 200 and the page contains "New Space"

  Scenario: Space Inventory page is accessible
    Given the app is serving on port 6417
    When a GET request is made to the space-inventory route
    Then the response is 200 and the page contains "Space Inventory"
