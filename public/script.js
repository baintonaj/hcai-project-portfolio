const array = ['HTML', 'CSS', 'JavaScript'];

if (document.getElementById("start-quiz")) {
    const user = {
        name: document.getElementById("username").value,
        age: document.getElementById("userage").value,
        skills: document.getElementById("skills-list").value
    }

    const updateUser = () => {
        user.name = document.getElementById("username").value;
        user.age = document.getElementById("userage").value;
        user.skills = array.toString();
    }

    const greetUser = () => {
            document.getElementById("greeting").innerHTML = "Hello, " + user.name + "!";
    }

    const checkAge = () => {
        document.getElementById("age-check").innerHTML = user.age <= 5 ?
            "You're too young to take this quiz." :
            "Welcome to the quiz!";
    }
    const displaySkills = () => {
        let skills = user.skills.split(",");
        document.getElementById("skills-list").innerHTML = skills.toString();
    }

    const startQuiz = () => {
        updateUser()
        greetUser()
        checkAge()
        displaySkills()
    }

    document.getElementById("start-quiz").addEventListener("click", startQuiz);
}

// Clicking clippy temporarily inverts the CSS colors of the entire body.
if (document.getElementById("clippy")) {
    document.getElementById("clippy").addEventListener("mousedown", () => {
        document.body.classList.add("inverted");
    });
    document.addEventListener("mouseup", () => {
        document.body.classList.remove("inverted");
    });
}

if (document.getElementById("contact")) {
    document.getElementById("contact").addEventListener("submit", async (e) => {
        e.preventDefault();
        const message = document.getElementById("message").value;
        const retrievalMethod = document.getElementById("retrieval-method").value || "semantic";
        const res = await fetch('/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ participantID: "user", input: message, retrievalMethod })
        });
        const data = await res.json();
        document.getElementById("response").textContent = data.botResponse || data.error;
        if (data.retrievedDocuments?.length > 0) {
            const list = document.getElementById("evidence-list");
            list.innerHTML = "";
            data.retrievedDocuments.forEach((doc) => {
                const li = document.createElement("li");
                li.textContent = `[${doc.docName}] Relevance: ${Math.round(doc.relevanceScore * 100)}% -- ${doc.chunkText.slice(0, 150)}`;
                list.appendChild(li);
            });
            document.getElementById("evidence-section").style.display = "block";
        }

        if (data.confidenceMetrics) {
            const metrics = data.confidenceMetrics;
            document.getElementById("confidence-overall").textContent =
                `Overall Confidence: ${Math.round(metrics.overallConfidence * 100)}%`;
            document.getElementById("confidence-retrieval").textContent =
                `Retrieval Confidence: ${Math.round(metrics.retrievalConfidence * 100)}%`;
            document.getElementById("confidence-method").textContent =
                `Method: ${metrics.retrievalMethod}`;
            document.getElementById("confidence-section").style.display = "block";
        }

    });
}

// Log click events on the "Submit" button
if (document.getElementById('submit')) {
    document.getElementById('submit').addEventListener('click', () => {
        logEvent('click', 'Send Button');
    });
}

if (document.getElementById('message')) {
    // Log hover and focus events on the input field
    document.getElementById('message').addEventListener('mouseover', () => {
        logEvent('hover', 'User Input');
    });
    document.getElementById('message').addEventListener('focus', () => {
        logEvent('focus', 'User Input');
    });
}

// Function to log events to the server
function logEvent(type, element) {
    fetch('/log-event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventType: type, elementName: element, timestamp: new Date() })
    });
}

const loadDocuments = async () => {
    const response = await fetch("/documents");
    const docs = await response.json();

    const documentsList = document.getElementById("documents-list");
    documentsList.innerHTML = "";

    for (const doc of docs) {
        const li = document.createElement("li");
        li.textContent = `${doc.filename} : ${doc.processingStatus}`;
        documentsList.appendChild(li);
    }
}

if (document.getElementById("upload-btn")) {
    const uploadBtn = document.getElementById("upload-btn");
    const fileInput = document.getElementById("document-upload");
    uploadBtn.addEventListener("click", async () => {
        const file = fileInput.files[0];
        if (!file) return alert("Choose a file first.");
        const formData = new FormData();
        formData.append("document", file);
        await fetch("/upload-document", {
            method: "POST",
            body: formData
        });

        await loadDocuments();
    });

    loadDocuments();
}