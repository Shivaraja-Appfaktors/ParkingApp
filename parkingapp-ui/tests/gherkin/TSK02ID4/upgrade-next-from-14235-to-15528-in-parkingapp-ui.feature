Feature: Upgrade next from 14.2.35 to 15.5.28 in parkingapp-ui

  Scenario: Installed next version is 15.5.28
    Given parkingapp-ui has next upgraded to 15.5.28
    When the installed package version of next is read
    Then the version is exactly 15.5.28

  Scenario: App serves home page after upgrade
    Given the app is running on port 6417
    When a GET request is made to the app root
    Then the response status is 200 and the page serves content

  Scenario: Login page is accessible after upgrade
    Given the app is running on port 6417
    When a GET request is made to the login page at port 6417
    Then the response status is 200 and the HTML contains a sign-in form
