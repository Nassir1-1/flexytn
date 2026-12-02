const mongoose = require("mongoose");

const movieSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },

  director: {
    type: String,
    default: ""
  },

  year: {
    type: Number
  },

  genre: {
    type: String,
    default: ""
  },

  description: {
    type: String,
    default: ""
  },

  posterUrl: {
    type: String,
    default: ""
  },

  videoUrl: {
    type: String,
    default: ""
  }

}, { timestamps: true });

module.exports = mongoose.model("Movie", movieSchema);
