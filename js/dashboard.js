import { auth, db } from "./firebase.js";
import { ADMIN_EMAIL } from "./firebase-config.js";
import { cloudinaryConfig } from "./cloudinary-config.js";

import emailjs from "https://cdn.jsdelivr.net/npm/@emailjs/browser@4/+esm";

import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

import {
  collection,
  addDoc,
  getDocs,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

// ==========================================
// GLOBAL VARIABLES
// ==========================================

const $ = selector => document.querySelector(selector);

let currentUser = null;
let projects = [];
let toastTimer = null;

const ADMIN_COLLECTIONS = {
  projects: "projects",
  gallery: "gallery",
  messages: "messages",
  profile: "siteContent",
  website: "siteContent"
};

// ==========================================
// HELPER FUNCTIONS
// ==========================================

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function showToast(message) {
  const element = $("#toast");
  if (!element) return;

  element.textContent = message;
  element.classList.add("show");

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    element.classList.remove("show");
  }, 3000);
}

function setStatus(selector, message) {
  const element = $(selector);
  if (element) element.textContent = message;
}

function setButtonLoading(button, loading, text = "") {
  if (!button) return;

  button.disabled = loading;

  if (loading) {
    button.dataset.originalText = button.textContent;
    button.textContent = text || "Please wait...";
  } else if (button.dataset.originalText) {
    button.textContent = button.dataset.originalText;
    delete button.dataset.originalText;
  }
}

// ==========================================
// AUTHENTICATION
// ==========================================

onAuthStateChanged(auth, async user => {
  if (!user || user.email !== ADMIN_EMAIL) {
    location.replace("index.html");
    return;
  }

  currentUser = user;

  const email = $("#adminEmail");
  if (email) email.textContent = user.email;

  await refreshDashboard();
});

$("#logoutBtn")?.addEventListener("click", async () => {
  try {
    await signOut(auth);
    location.replace("index.html");
  } catch (error) {
    showToast("Logout failed: " + error.message);
  }
});

// ==========================================
// NAVIGATION
// ==========================================

const pageTitles = {
  overview: "Overview",
  projects: "Projects",
  gallery: "Photo Gallery",
  profile: "Profile & Skills",
  website: "Website Content",
  messages: "Messages",
  settings: "Settings"
};

function showView(name) {
  document.querySelectorAll(".view").forEach(view => {
    view.classList.toggle(
      "active",
      view.id === `view-${name}`
    );
  });

  document.querySelectorAll(".nav-link").forEach(link => {
    link.classList.toggle(
      "active",
      link.dataset.view === name
    );
  });

  if ($("#pageTitle")) {
    $("#pageTitle").textContent =
      pageTitles[name] || "Overview";
  }

  if (name === "gallery") loadGalleryPhotos();
  if (name === "messages") loadMessages();
}

document.querySelectorAll("[data-view]").forEach(link => {
  link.addEventListener("click", event => {
    event.preventDefault();
    showView(link.dataset.view);
  });
});

document.querySelectorAll("[data-go]").forEach(button => {
  button.addEventListener("click", () => {
    showView(button.dataset.go);
  });
});

// ==========================================
// DASHBOARD REFRESH
// ==========================================

async function refreshDashboard() {
  await Promise.allSettled([
    loadProjects(),
    loadProfile(),
    loadMessages(),
    loadWebsiteContent(),
    loadGalleryPhotos()
  ]);
}

// ==========================================
// CLOUDINARY IMAGE UPLOAD
// ==========================================

async function uploadToCloudinary(file) {
  if (!cloudinaryConfig?.cloudName ||
      !cloudinaryConfig?.uploadPreset) {
    throw new Error("Cloudinary configuration missing.");
  }

  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp"
  ];

  if (!allowedTypes.includes(file.type)) {
    throw new Error("Only JPG, PNG and WebP images allowed.");
  }

  if (file.size > 5 * 1024 * 1024) {
    throw new Error("Image must be under 5 MB.");
  }

  const formData = new FormData();

  formData.append("file", file);
  formData.append("upload_preset", cloudinaryConfig.uploadPreset);
  formData.append("folder", "portfolio");

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${cloudinaryConfig.cloudName}/image/upload`,
    {
      method: "POST",
      body: formData
    }
  );

  const result = await response.json();

  if (!response.ok) {
    throw new Error(
      result.error?.message || "Cloudinary upload failed."
    );
  }

  return {
    imageUrl: result.secure_url,
    imagePublicId: result.public_id
  };
}

// ==========================================
// PROJECT MANAGEMENT
// ==========================================

async function loadProjects() {
  try {
    const snapshot = await getDocs(
      query(
        collection(db, "projects"),
        orderBy("createdAt", "desc")
      )
    );

    projects = snapshot.docs.map(item => ({
      id: item.id,
      ...item.data()
    }));

    if ($("#projectCount")) {
      $("#projectCount").textContent =
        projects.filter(item => item.published !== false).length;
    }

    renderProjects();

  } catch (error) {
    console.error("Project loading:", error);

    if ($("#projectList")) {
      $("#projectList").textContent =
        "Project loading failed: " + error.message;
    }
  }
}

function renderProjects() {
  const host = $("#projectList");
  if (!host) return;

  if (!projects.length) {
    host.innerHTML = `
      <div class="empty-state">
        No projects available. Add your first project.
      </div>
    `;
    return;
  }

  host.innerHTML = projects.map(project => `
    <article class="project-row">

      ${
        project.imageUrl
          ? `<img class="project-thumb"
              src="${escapeHtml(project.imageUrl)}"
              alt="${escapeHtml(project.title)}">`
          : `<div class="project-thumb"></div>`
      }

      <div class="project-info">
        <b>${escapeHtml(project.title || "Untitled")}</b>
        <small>
          ${escapeHtml(project.category || "Uncategorized")}
          · ${project.published === false ? "Draft" : "Published"}
        </small>
      </div>

      <div class="row-actions">
        <button class="small-btn"
          data-edit="${escapeHtml(project.id)}">Edit</button>

        <button class="small-btn delete"
          data-delete="${escapeHtml(project.id)}">Delete</button>
      </div>

    </article>
  `).join("");

  host.querySelectorAll("[data-edit]").forEach(button => {
    button.addEventListener("click", () => {
      editProject(button.dataset.edit);
    });
  });

  host.querySelectorAll("[data-delete]").forEach(button => {
    button.addEventListener("click", () => {
      deleteProject(button.dataset.delete);
    });
  });
}

// ==========================================
// PROJECT DIALOG
// ==========================================

const projectDialog = $("#projectDialog");

$("#addProjectBtn")?.addEventListener("click", () => {
  openProjectDialog();
});

$("#closeDialog")?.addEventListener("click", closeProjectDialog);
$("#cancelDialog")?.addEventListener("click", closeProjectDialog);

function openProjectDialog(project = null) {
  const form = $("#projectForm");

  if (!form || !projectDialog) return;

  form.reset();

  $("#projectId").value = project?.id || "";
  $("#dialogTitle").textContent =
    project ? "Edit project" : "Add project";

  $("#projectTitle").value = project?.title || "";
  $("#projectCategory").value = project?.category || "";
  $("#projectDescription").value = project?.description || "";
  $("#projectLink").value = project?.link || "";

  $("#projectPublished").checked =
    project?.published !== false;

  setStatus("#projectStatus", "");

  projectDialog.showModal();
}

function closeProjectDialog() {
  if (projectDialog?.open) {
    projectDialog.close();
  }

  $("#projectForm")?.reset();

  if ($("#projectId")) $("#projectId").value = "";

  setStatus("#projectStatus", "");
}

function editProject(id) {
  const project = projects.find(item => item.id === id);

  if (project) openProjectDialog(project);
}

// ==========================================
// SAVE PROJECT
// ==========================================

$("#projectForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  const button = event.submitter;
  const status = $("#projectStatus");

  setButtonLoading(button, true, "Saving...");
  status.textContent = "Saving project...";

  try {
    const id = $("#projectId").value;

    const title = $("#projectTitle").value.trim();

    if (!title) {
      throw new Error("Project title is required.");
    }

    const data = {
      title,
      category: $("#projectCategory").value.trim(),
      description: $("#projectDescription").value.trim(),
      link: $("#projectLink").value.trim(),
      published: $("#projectPublished").checked,
      updatedAt: serverTimestamp()
    };

    const file = $("#projectImage")?.files[0];

    if (file) {
      status.textContent = "Uploading image...";

      const uploaded = await uploadToCloudinary(file);

      data.imageUrl = uploaded.imageUrl;
      data.imagePublicId = uploaded.imagePublicId;
    }

    if (id) {
      await updateDoc(doc(db, "projects", id), data);
    } else {
      await addDoc(collection(db, "projects"), {
        ...data,
        createdAt: serverTimestamp()
      });
    }

    closeProjectDialog();

    await loadProjects();

    showToast(id ? "Project updated!" : "Project added!");

  } catch (error) {
    console.error("Project save:", error);
    status.textContent = error.message;

  } finally {
    setButtonLoading(button, false);
  }
});

// ==========================================
// DELETE PROJECT
// ==========================================

async function deleteProject(id) {
  const project = projects.find(item => item.id === id);

  if (!project) return;

  if (!confirm(`Delete "${project.title}"?`)) return;

  try {
    await deleteDoc(doc(db, "projects", id));

    await loadProjects();

    showToast("Project deleted!");

  } catch (error) {
    showToast("Delete failed: " + error.message);
  }
}

// ==========================================
// PROFILE MANAGEMENT
// ==========================================

async function loadProfile() {
  try {
    const snapshot = await getDoc(
      doc(db, "siteContent", "profile")
    );

    if (!snapshot.exists()) return;

    const profile = snapshot.data();

    $("#displayName").value = profile.displayName || "";
    $("#headline").value = profile.headline || "";
    $("#bioText").value = profile.bio || "";

    $("#skillsText").value =
      Array.isArray(profile.skills)
        ? profile.skills.join(", ")
        : "";

    const preview = $("#profilePhotoPreview");

    if (preview) {
      preview.src = profile.photoUrl || "";
      preview.style.display =
        profile.photoUrl ? "block" : "none";
    }

  } catch (error) {
    console.error("Profile load:", error);
    setStatus("#profileStatus", error.message);
  }
}

// ==========================================
// PROFILE PHOTO PREVIEW
// ==========================================

$("#profilePhoto")?.addEventListener("change", event => {
  const file = event.target.files[0];
  const preview = $("#profilePhotoPreview");

  if (!file || !preview) return;

  try {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      throw new Error("Only JPG, PNG and WebP allowed.");
    }

    if (file.size > 5 * 1024 * 1024) {
      throw new Error("Image must be under 5 MB.");
    }

    preview.src = URL.createObjectURL(file);
    preview.style.display = "block";

    setStatus("#profileStatus", "");

  } catch (error) {
    event.target.value = "";
    setStatus("#profileStatus", error.message);
  }
});

// ==========================================
// SAVE PROFILE
// ==========================================

$("#profileForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  const button = event.submitter;
  const status = $("#profileStatus");

  setButtonLoading(button, true, "Saving...");
  status.textContent = "Saving profile...";

  try {
    const profileRef = doc(db, "siteContent", "profile");

    const oldSnapshot = await getDoc(profileRef);
    const oldData = oldSnapshot.exists()
      ? oldSnapshot.data()
      : {};

    const data = {
      displayName: $("#displayName").value.trim(),
      headline: $("#headline").value.trim(),
      bio: $("#bioText").value.trim(),

      skills: $("#skillsText").value
        .split(",")
        .map(skill => skill.trim())
        .filter(Boolean),

      updatedAt: serverTimestamp()
    };

    const file = $("#profilePhoto")?.files[0];

    if (file) {
      status.textContent = "Uploading profile photo...";

      const uploaded = await uploadToCloudinary(file);

      data.photoUrl = uploaded.imageUrl;
      data.photoPublicId = uploaded.imagePublicId;

    } else {
      data.photoUrl = oldData.photoUrl || "";
      data.photoPublicId = oldData.photoPublicId || "";
    }

    await setDoc(profileRef, data, { merge: true });

    status.textContent = "Profile saved successfully!";

    const preview = $("#profilePhotoPreview");

    if (preview) {
      preview.src = data.photoUrl;
      preview.style.display =
        data.photoUrl ? "block" : "none";
    }

    $("#profilePhoto").value = "";

    showToast("Profile saved!");

  } catch (error) {
    console.error("Profile save:", error);
    status.textContent = error.message;

  } finally {
    setButtonLoading(button, false);
  }
});

// ==========================================
// MESSAGES MANAGEMENT
// ==========================================

async function loadMessages() {
  try {
    const snapshot = await getDocs(
      query(
        collection(db, "messages"),
        orderBy("createdAt", "desc")
      )
    );

    const messages = snapshot.docs.map(item => ({
      id: item.id,
      ...item.data()
    }));

    if ($("#messageCount")) {
      $("#messageCount").textContent = messages.length;
    }

    const host = $("#messageList");
    if (!host) return;

    if (!messages.length) {
      host.innerHTML = `
        <div class="empty-state">
          No messages received yet.
        </div>
      `;
      return;
    }

    host.innerHTML = messages.map(message => `
      <article class="message-row">
        <div class="project-info">

          <b>${escapeHtml(message.name || "Visitor")}</b>

          <small>${escapeHtml(message.email || "")}</small>

          <p>
            <strong>Service:</strong>
            ${escapeHtml(message.service || "")}
          </p>

          <p>${escapeHtml(message.message || "")}</p>

          <textarea
            id="reply-${escapeHtml(message.id)}"
            placeholder="Write your reply..."
            rows="3"
            style="width:100%;margin-top:12px;padding:12px;"
          ></textarea>

          <div style="display:flex;gap:10px;margin-top:10px;flex-wrap:wrap;">

            <button class="small-btn"
              data-reply="${escapeHtml(message.id)}"
              data-email="${escapeHtml(message.email || "")}"
              data-name="${escapeHtml(message.name || "Visitor")}">
              Send Reply
            </button>

            <button class="small-btn delete"
              data-message-delete="${escapeHtml(message.id)}">
              Delete Message
            </button>

          </div>

          <p id="reply-status-${escapeHtml(message.id)}"></p>

        </div>
      </article>
    `).join("");

    host.querySelectorAll("[data-reply]").forEach(button => {
      button.addEventListener("click", () => sendReply(button));
    });

    host.querySelectorAll("[data-message-delete]").forEach(button => {
      button.addEventListener("click", () => {
        deleteMessage(button.dataset.messageDelete);
      });
    });

  } catch (error) {
    console.error("Messages load:", error);

    if ($("#messageList")) {
      $("#messageList").textContent =
        "Messages load failed: " + error.message;
    }
  }
}

// ==========================================
// EMAILJS REPLY
// ==========================================

async function sendReply(button) {
  const id = button.dataset.reply;
  const email = button.dataset.email;
  const name = button.dataset.name;

  const input = document.getElementById(`reply-${id}`);
  const status = document.getElementById(`reply-status-${id}`);

  const reply = input?.value.trim();

  if (!email || !reply) {
    status.textContent = "Email and reply are required.";
    return;
  }

  setButtonLoading(button, true, "Sending...");

  status.textContent = "Sending reply...";

  try {
    await emailjs.send(
      "service_qpgi9zg",
      "template_a98m3sc",
      {
        to_email: email,
        to_name: name,
        reply_message: reply
      },
      {
        publicKey: "i1cjTKpFm3IXoxCXI"
      }
    );

    status.textContent = "Reply sent successfully!";
    input.value = "";

  } catch (error) {
    console.error("EmailJS:", error);

    status.textContent =
      "Reply failed: " + (error.text || error.message);

  } finally {
    setButtonLoading(button, false);
  }
}

// ==========================================
// DELETE MESSAGE
// ==========================================

async function deleteMessage(id) {
  if (!confirm("Permanently delete this message?")) return;

  try {
    await deleteDoc(doc(db, "messages", id));

    await loadMessages();

    showToast("Message deleted!");

  } catch (error) {
    showToast("Delete failed: " + error.message);
  }
}

// ==========================================
// WEBSITE CONTENT
// ==========================================

const websiteRef = doc(db, "siteContent", "website");

const websiteFields = {
  hero: [
    "heroTitle",
    "heroDescription",
    "heroEyebrow",
    "heroButtonText"
  ],

  about: [
    "aboutHeading",
    "aboutLead",
    "aboutDescription"
  ],

  contact: [
    "contactHeading",
    "contactDescription",
    "contactEmail"
  ],

  footer: [
    "footerFacebook",
    "footerInstagram",
    "footerFiverr",
    "footerBehance"
  ]
};

async function loadWebsiteContent() {
  try {
    const snapshot = await getDoc(websiteRef);

    if (!snapshot.exists()) return;

    const data = snapshot.data();

    Object.values(websiteFields).flat().forEach(field => {
      const element = $("#" + field);

      if (element) {
        element.value = data[field] || "";
      }
    });

  } catch (error) {
    console.error("Website content:", error);

    showToast(
      "Website content load failed: " + error.message
    );
  }
}

async function saveWebsiteSection(
  formId,
  statusId,
  fields,
  successMessage
) {
  const form = $(formId);
  const status = $(statusId);

  if (!form || !status) return;

  const button = form.querySelector('[type="submit"]');

  setButtonLoading(button, true, "Saving...");

  status.textContent = "Saving...";

  try {
    const data = {};

    fields.forEach(field => {
      const element = $("#" + field);

      if (!element) {
        throw new Error(field + " field missing.");
      }

      data[field] = element.value.trim();
    });

    data.updatedAt = serverTimestamp();

    await setDoc(websiteRef, data, { merge: true });

    status.textContent = successMessage;

    showToast(successMessage);

  } catch (error) {
    console.error("Website save:", error);

    status.textContent =
      "Save failed: " + error.message;

  } finally {
    setButtonLoading(button, false);
  }
}

// HERO

$("#heroForm")?.addEventListener("submit", event => {
  event.preventDefault();

  saveWebsiteSection(
    "#heroForm",
    "#heroStatus",
    websiteFields.hero,
    "Hero section saved successfully!"
  );
});

// ABOUT

$("#aboutForm")?.addEventListener("submit", event => {
  event.preventDefault();

  saveWebsiteSection(
    "#aboutForm",
    "#aboutStatus",
    websiteFields.about,
    "About section saved successfully!"
  );
});

// CONTACT

$("#contactContentForm")?.addEventListener("submit", event => {
  event.preventDefault();

  saveWebsiteSection(
    "#contactContentForm",
    "#contactContentStatus",
    websiteFields.contact,
    "Contact section saved successfully!"
  );
});

// FOOTER

$("#footerForm")?.addEventListener("submit", event => {
  event.preventDefault();

  saveWebsiteSection(
    "#footerForm",
    "#footerStatus",
    websiteFields.footer,
    "Footer settings saved successfully!"
  );
});

// ==========================================
// PHOTO GALLERY MANAGEMENT
// ==========================================

async function loadGalleryPhotos() {
  const host = $("#galleryAdminList");
  if (!host) return;

  host.innerHTML = `
    <div class="empty-state">
      Loading gallery...
    </div>
  `;

  try {
    const snapshot = await getDocs(
      query(
        collection(db, "gallery"),
        orderBy("createdAt", "desc")
      )
    );

    const photos = snapshot.docs.map(item => ({
      id: item.id,
      ...item.data()
    }));

    if ($("#galleryCount")) {
      $("#galleryCount").textContent = photos.length;
    }

    if (!photos.length) {
      host.innerHTML = `
        <div class="empty-state">
          No photos uploaded yet.
        </div>
      `;
      return;
    }

    host.innerHTML = photos.map(photo => `
      <article class="project-row">

        <img
          class="project-thumb"
          src="${escapeHtml(photo.imageUrl || "")}"
          alt="${escapeHtml(photo.title || "Gallery Photo")}"
          loading="lazy"
        >

        <div class="project-info">
          <b>${escapeHtml(photo.title || "Gallery Photo")}</b>
          <small>Uploaded photo</small>
        </div>

        <div class="row-actions">
          <button class="small-btn delete"
            data-gallery-delete="${escapeHtml(photo.id)}">
            Delete
          </button>
        </div>

      </article>
    `).join("");

    host.querySelectorAll("[data-gallery-delete]").forEach(button => {
      button.addEventListener("click", () => {
        deleteGalleryPhoto(button.dataset.galleryDelete);
      });
    });

  } catch (error) {
    console.error("Gallery load:", error);

    host.textContent =
      "Gallery load failed: " + error.message;
  }
}

// ==========================================
// UPLOAD GALLERY PHOTOS
// ==========================================

$("#galleryForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  const input = $("#galleryImages");
  const button = $("#galleryUploadBtn");
  const status = $("#galleryStatus");

  const files = Array.from(input?.files || []);

  if (!files.length) {
    status.textContent = "Please select photos first.";
    return;
  }

  if (files.length > 20) {
    status.textContent = "Maximum 20 photos at once.";
    return;
  }

  setButtonLoading(button, true, "Uploading...");

  let success = 0;
  let failed = 0;

  try {
    for (let index = 0; index < files.length; index++) {
      status.textContent =
        `Uploading ${index + 1}/${files.length}...`;

      try {
        const uploaded = await uploadToCloudinary(files[index]);

        await addDoc(collection(db, "gallery"), {
          imageUrl: uploaded.imageUrl,
          imagePublicId: uploaded.imagePublicId,
          title: files[index].name,
          createdAt: serverTimestamp()
        });

        success++;

      } catch (error) {
        console.error("Gallery upload:", error);
        failed++;
      }
    }

    status.textContent =
      `Uploaded: ${success} | Failed: ${failed}`;

    input.value = "";

    await loadGalleryPhotos();

    if (success) {
      showToast(`${success} photo(s) uploaded!`);
    }

  } catch (error) {
    console.error(error);
    status.textContent = error.message;

  } finally {
    setButtonLoading(button, false);
  }
});

// ==========================================
// DELETE GALLERY PHOTO
// ==========================================

async function deleteGalleryPhoto(id) {
  if (!confirm("Delete this gallery photo?")) return;

  try {
    await deleteDoc(doc(db, "gallery", id));

    await loadGalleryPhotos();

    showToast("Gallery photo deleted!");

  } catch (error) {
    console.error("Gallery delete:", error);

    showToast("Delete failed: " + error.message);
  }
}

// ==========================================
// DASHBOARD INITIALIZED
// ==========================================

console.log("PARTHO ADMIN DASHBOARD READY");
