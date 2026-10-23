Feature: Vehicle Entries list/search and Vehicle Entry Detail screens

  Scenario: Vehicle entries page loads and renders the page title
    Given the vehicle entries feature is available at port 6417
    When a GET request is made to the vehicle-entries route
    Then the vehicle-entries page returns 200 and contains "Vehicle Entries"

  Scenario: Vehicle entries page renders the license plate filter
    Given the vehicle entries feature is available at port 6417
    When a GET request is made to the vehicle-entries route
    Then the vehicle-entries page returns 200 and contains "License Plate"

  Scenario: Vehicle entry detail page loads for an entry id
    Given the vehicle entries feature is available at port 6417
    When a GET request is made to the vehicle-entry-detail route with id "test-entry-id"
    Then the vehicle-entry-detail page returns 200 and contains "Vehicle Entry Detail"

  Scenario: Vehicle entries filter form apply button is present
    Given the vehicle entries feature is available at port 6417
    When a GET request is made to the vehicle-entries route
    Then the vehicle-entries page returns 200 and contains "Apply Filters"
