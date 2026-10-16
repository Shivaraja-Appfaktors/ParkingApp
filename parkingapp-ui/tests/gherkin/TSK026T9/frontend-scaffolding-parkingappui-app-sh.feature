Feature: Frontend: Scaffolding parkingapp-ui app shell

  Scenario: App shell renders navigation with module links
    Given the app is running on port 6417
    When a GET request is made to the login page
    Then the HTML contains navigation links for Parking Spaces, Vehicle Entry, and Reservations

  Scenario: Login page renders credentials form
    Given the app is running on port 6417
    When a GET request is made to the login page
    Then the HTML contains email input, password input, and a sign-in button

  Scenario: Parking spaces module page is accessible
    Given the app is running on port 6417
    When a GET request is made to the parking-spaces route
    Then the response status is 200 and the page renders without error
