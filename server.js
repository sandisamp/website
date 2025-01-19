import express from "express";
import path from "path";
import { fileURLToPath } from "url";

const app = express();
const PORT = 5000;

// Resolve __dirname
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Serve static files
app.use(express.static(path.join(__dirname, "public")));

// Routes for pages
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "views", "index.html"));
});

app.get("/404", (req, res) => {
  res.sendFile(path.join(__dirname, "views", "404.html"));
});

app.get("/:page", (req, res) => {
  const pagePath = path.join(__dirname, "views", `${req.params.page}.html`);
  res.sendFile(pagePath, (err) => {
    if (err) {
      res.redirect("/404");
    }
  });
});

// Start the server
app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
