const express = require("express");
const router = express.Router();
const authenticateToken = require("../middleware/authMiddleware");
const Movie = require("../Models/Movie");

router.get("/", authenticateToken(["Admin","USER"]), async (req, res) => {
  try {
    const movies = await Movie.find();
    res.json(movies);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});


router.post("/", authenticateToken(["Admin"]), async (req, res) => {
  const movie = new Movie(req.body);
  try {
    const newMovie = await movie.save();
    res.status(201).json(newMovie);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

router.route("/:id")
  .get(authenticateToken(["Admin", "User"]), async (req, res) => {
    try {
      const movie = await Movie.findById(req.params.id);
      if (!movie) return res.status(404).json({ message: "Movie not found" });
      res.json(movie);
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  })
  .put(authenticateToken(["Admin"]), async (req, res) => {
    try {
      const updatedMovie = await Movie.findByIdAndUpdate(req.params.id, req.body, { new: true });
      if (!updatedMovie) return res.status(404).json({ message: "Movie not found" });
      res.json(updatedMovie);
    } catch (err) {
      res.status(400).json({ message: err.message });
    }
  })
  .delete(authenticateToken(["Admin"]), async (req, res) => {
    try {
      const movie = await Movie.findByIdAndDelete(req.params.id);
      if (!movie) return res.status(404).json({ message: "Movie not found" });
      res.json({ message: "Movie deleted" });
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  });

module.exports = router;
