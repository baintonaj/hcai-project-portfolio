// Event listener for the form submission
// TODO: target the contact form then add an event listener to the existing function
document.getElementById("contact").addEventListener("submit",
async (event) => {
    event.preventDefault();  // Prevent form from submitting the traditional way

    // Gather form data
    // TODO: get the form input data by element ID
    const formData = {
        name: document.getElementById("name").value.trim(),
        email: document.getElementById("email").value.trim(),
        message: document.getElementById("message").value.trim(),
    };

    // Send the form data to the server using fetch()
    // TODO: add the route to await inside fetch() function
    // TODO: pass the data into the JSON.stringify() function
    const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
    });

    // Get the server's response
    const data = await response.json();

    // Display the server's response in the browser
    // TODO add the element ID to display server response
    document.getElementById("response").textContent = data.confirmation;

    // Log the server's response to the console
    // TODO pass the variable to log the server response to the console
    console.log(data);
});