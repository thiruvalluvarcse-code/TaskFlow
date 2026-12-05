"use strict";

const STORAGE_KEY = "taskflow-tasks";
let tasks = [];
let currentFilter = "all";
let toastTimer;
const taskList = document.getElementById("task-list");
const taskInput = document.getElementById("task-input");
const clearCompletedButton = document.getElementById("clear-completed");

// Restore valid task records and recover safely if saved JSON is damaged.
function load() {
  try {
    const storedTasks = localStorage.getItem(STORAGE_KEY);
    if (!storedTasks) {
      tasks = [];
      return;
    }

    const parsedTasks = JSON.parse(storedTasks);
    if (!Array.isArray(parsedTasks)) {
      throw new TypeError("Saved tasks must be an array.");
    }

    tasks = parsedTasks.filter((task) =>
      task &&
      (typeof task.id === "number" || typeof task.id === "string") &&
      typeof task.text === "string" &&
      typeof task.done === "boolean"
    );
  } catch (error) {
    tasks = [];
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (storageError) {
      // Storage can be unavailable in restricted browser contexts.
    }
  }
}

// Save the current task array in the browser's local storage.
function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  } catch (error) {
    showToast("Could not save tasks in this browser.", "!");
  }
}

function getVisibleTasks() {
  if (currentFilter === "active") return tasks.filter((task) => !task.done);
  if (currentFilter === "completed") return tasks.filter((task) => task.done);
  return tasks;
}

// Rebuild the visible task list and refresh the dashboard counts.
function render() {
  taskList.replaceChildren();
  const visibleTasks = getVisibleTasks();

  if (visibleTasks.length === 0) {
    taskList.append(createEmptyState());
  } else {
    visibleTasks.forEach((task) => taskList.append(createTaskRow(task)));
  }

  updateCounter();
}

function createTaskRow(task) {
  const row = document.createElement("li");
  row.className = `task-row${task.done ? " is-done" : ""}`;
  row.dataset.taskId = String(task.id);

  const main = document.createElement("div");
  main.className = "task-main";

  const toggleButton = document.createElement("button");
  toggleButton.className = "task-check";
  toggleButton.type = "button";
  toggleButton.dataset.action = "toggle";
  toggleButton.setAttribute("aria-label", task.done ? "Mark task active" : "Mark task completed");
  toggleButton.setAttribute("aria-pressed", String(task.done));
  toggleButton.innerHTML = '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m3.5 8 3 3 6-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  const textContainer = document.createElement("div");
  const title = document.createElement("p");
  title.className = "task-text";
  title.textContent = task.text;
  const status = document.createElement("span");
  status.className = "task-status";
  status.textContent = task.done ? "Completed" : "In progress";
  textContainer.append(title, status);
  main.append(toggleButton, textContainer);

  const actions = document.createElement("div");
  actions.className = "task-actions";
  const deleteButton = document.createElement("button");
  deleteButton.className = "delete-button";
  deleteButton.type = "button";
  deleteButton.dataset.action = "delete";
  deleteButton.setAttribute("aria-label", `Delete task: ${task.text}`);
  deleteButton.innerHTML = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4.5 7h15M10 11v6m4-6v6M6.5 7l.8 13h9.4l.8-13M9 7V4.5h6V7" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  actions.append(deleteButton);
  row.append(main, actions);
  return row;
}

function createEmptyState() {
  const state = document.createElement("li");
  state.className = "empty-state";

  const icon = document.createElement("span");
  icon.className = "empty-icon";
  icon.setAttribute("aria-hidden", "true");
  icon.innerHTML = '<svg viewBox="0 0 24 24" fill="none"><path d="M7 4.5h10a2 2 0 0 1 2 2v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-12a2 2 0 0 1 2-2Z" stroke="currentColor" stroke-width="1.6"/><path d="M8.5 9h7M8.5 12.5h7M8.5 16h4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
  const title = document.createElement("strong");
  const message = document.createElement("p");

  if (tasks.length === 0) {
    title.textContent = "A fresh start!";
    message.textContent = "Add your first task and make today count.";
  } else if (currentFilter === "active" && tasks.every((task) => task.done)) {
    title.textContent = "Everything is done!";
    message.textContent = "You’ve completed every task. Enjoy the breathing room.";
  } else if (currentFilter === "completed") {
    title.textContent = "No completed tasks yet";
    message.textContent = "Check off a task when you finish it.";
  } else {
    title.textContent = "All caught up!";
    message.textContent = "There are no tasks in this view.";
  }

  state.append(icon, title, message);
  return state;
}

// Add non-empty task text, then return to the complete task list.
function addTask(event) {
  event.preventDefault();
  const text = taskInput.value.trim();
  if (!text) {
    taskInput.focus();
    return;
  }

  const id = Date.now() + Math.floor(Math.random() * 1000);
  tasks.unshift({ id, text, done: false });
  save();
  taskInput.value = "";
  currentFilter = "all";
  updateFilterButtons();
  render();
  showToast("Task added");
  taskInput.focus();
}

// Flip a task between active and completed.
function toggleTask(id) {
  const task = tasks.find((item) => String(item.id) === String(id));
  if (!task) return;
  task.done = !task.done;
  save();
  render();
  showToast(task.done ? "Task completed" : "Task moved to active");
}

// Animate a selected row before removing it from saved state.
function deleteTask(id, row) {
  row.classList.add("is-removing");
  const button = row.querySelector("button");
  if (button) button.disabled = true;

  window.setTimeout(() => {
    tasks = tasks.filter((task) => String(task.id) !== String(id));
    save();
    render();
    showToast("Task deleted");
  }, 200);
}

// Select a list view and update the filter controls.
function filterTasks(filter) {
  currentFilter = filter;
  updateFilterButtons();
  render();
}

function updateFilterButtons() {
  document.querySelectorAll(".filter-button").forEach((button) => {
    const selected = button.dataset.filter === currentFilter;
    button.classList.toggle("is-selected", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
}

// Keep all summary numbers and clear-button state in sync with tasks.
function updateCounter() {
  const completed = tasks.filter((task) => task.done).length;
  const pending = tasks.length - completed;
  const allDoneMessage = document.getElementById("all-done-message");
  document.getElementById("total-count").textContent = String(tasks.length);
  document.getElementById("completed-count").textContent = String(completed);
  document.getElementById("pending-count").textContent = String(pending);
  document.getElementById("all-filter-count").textContent = String(tasks.length);
  document.getElementById("remaining-count").textContent =
    `${pending} ${pending === 1 ? "task" : "tasks"} left`;
  allDoneMessage.hidden = tasks.length === 0 || pending !== 0;
  allDoneMessage.textContent = "All tasks complete — you’ve earned a little breathing room.";
  clearCompletedButton.disabled = completed === 0;
}

function clearCompleted() {
  const completedRows = [...taskList.querySelectorAll(".task-row.is-done")];
  if (!tasks.some((task) => task.done)) return;
  if (!window.confirm("Clear all completed tasks? This cannot be undone.")) return;

  completedRows.forEach((row) => {
    row.classList.add("is-removing");
    row.querySelectorAll("button").forEach((button) => { button.disabled = true; });
  });

  window.setTimeout(() => {
    tasks = tasks.filter((task) => !task.done);
    save();
    render();
    showToast("Completed tasks cleared");
  }, completedRows.length ? 200 : 0);
}

function showToast(message, icon = "✓") {
  const region = document.getElementById("toast-region");
  const toast = document.createElement("div");
  toast.className = "toast";
  const symbol = document.createElement("span");
  symbol.className = "toast-icon";
  symbol.textContent = icon;
  const text = document.createElement("span");
  text.textContent = message;
  toast.append(symbol, text);
  region.replaceChildren(toast);
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toast.classList.add("is-leaving");
    window.setTimeout(() => toast.remove(), 200);
  }, 2600);
}

function setCurrentDate() {
  const date = new Date();
  const fullDate = new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric"
  }).format(date);
  const shortDate = new Intl.DateTimeFormat(undefined, {
    month: "long",
    day: "numeric",
    year: "numeric"
  }).format(date);
  document.getElementById("current-date").textContent = fullDate;
  document.getElementById("task-date").textContent = shortDate;
}

document.getElementById("add-task-form").addEventListener("submit", addTask);
taskList.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button || !taskList.contains(button) || button.disabled) return;
  const row = button.closest(".task-row");
  if (!row) return;
  if (button.dataset.action === "toggle") toggleTask(row.dataset.taskId);
  if (button.dataset.action === "delete") deleteTask(row.dataset.taskId, row);
});
document.querySelector(".filter-group").addEventListener("click", (event) => {
  const button = event.target.closest("button[data-filter]");
  if (button) filterTasks(button.dataset.filter);
});
clearCompletedButton.addEventListener("click", clearCompleted);

setCurrentDate();
load();
render();
