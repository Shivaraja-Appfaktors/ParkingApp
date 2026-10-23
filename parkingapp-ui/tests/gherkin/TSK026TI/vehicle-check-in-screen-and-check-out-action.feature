Feature: Frontend: Vehicle Check-In screen and check-out action on entry detail

  Scenario: Vehicle Check-In page is accessible
    Given the vehicle-check-in app is running on port 6417
    When a GET request is made to the vehicle-check-in route
    Then the vehicle-check-in page returns 200 and contains "Vehicle Check-In"

  Scenario: Vehicle Entry Detail page is accessible
    Given the vehicle-check-in app is running on port 6417
    When a GET request is made to the vehicle-entry-detail route
    Then the vehicle-check-in page returns 200 and contains "Vehicle Entry Detail"

  Scenario: Vehicle Check-In form is present in the page
    Given the vehicle-check-in app is running on port 6417
    When a GET request is made to the vehicle-check-in route
    Then the vehicle-check-in page returns 200 and contains "License Plate"
