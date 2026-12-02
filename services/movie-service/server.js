const express = require("express");
const mongoose = require("mongoose");
const movieRoutes = require("./src/routes/MovieRoutes");
const watchRoutes = require("./src/routes/WatchRoutes");
require("dotenv").config();

const app = express();
app.use(express.json());
const cors = require('cors');
app.use(cors({
  origin: 'http://localhost:3001',
  credentials: true
}));
app.use("/movies", watchRoutes);   // REST -> gRPC (Watch-Service), avant "/:id"
app.use("/movies", movieRoutes);

app.get("/hello", (req, res) => {
  res.send("Hello from the server!");
});

mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log("MongoDB connected"))
  .catch(err => console.log(err));

app.listen(process.env.PORT, () => {
  console.log(`Server running on port ${process.env.PORT}`);
});
