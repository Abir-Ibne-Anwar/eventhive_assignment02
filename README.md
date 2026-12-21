Git Repo: https://github.com/Abir-Ibne-Anwar/eventhive_assignment02.git
Live Deployment: https://eventhive-teal.vercel.app
Video link: https://drive.google.com/file/d/1jQjE3BNIb4JnKpMOhsZcRY7QvQnZPnwj/view?usp=sharing

Project Description:
I created EventHive is a backend API for an event and ticket booking platform. There Organizers can create events and manage community events and attendees can browse events, book tickets and cancel their bookings. Seat availability is tracked automatically. So an event can never be oversold.


The Main Functionalities:
- Creating accounts on the platform with authentication using JSON web tokens
- Role differentiation to identify whether a user is either an attendee or an organizer
- Ability of organizers to create events, edit and delete as much as needed
- Displaying all the events publicly and search for specific events.
- Being able to find the details about an event from all the events that are hosted on the platform in addition to information about the organizer.
- Book tickets to events and having automatic computation of cost plus checking the seat availability.
- Cancel bookings that will also free up seats to be reused by other people.
- A centralized method to show up error messages in a consistent JSON format.


Setup Instructions:
Node.js & PostgreSQL database.

Environment Variables:
Create a .env file.


