Feature: Backend: List filtered parking spaces and change space status API

  Scenario: Filter parking spaces by status returns only matching spaces
    Given parking spaces exist with statuses Free and Occupied
    When GET /parking-spaces is called with status filter Free
    Then the list response is 200 and contains only Free spaces

  Scenario: ChangeSpaceStatus on an inactive space returns 409
    Given a parking space exists and is inactive
    When the change-status endpoint is called for the inactive space with status Reserved
    Then the space status API responds with status 409

  Scenario: ChangeSpaceStatus with an invalid status value returns 400
    Given an existing parking space for status change
    When the change-status endpoint is called with an invalid status blocked
    Then the space status API responds with status 400

  Scenario: ChangeSpaceStatus for an unknown space ID returns 404
    Given no parking space exists with the unknown ID
    When the change-status endpoint is called for the unknown space ID with status Free
    Then the space status API responds with status 404
