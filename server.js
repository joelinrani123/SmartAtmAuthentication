const express = require("express");
const path = require("path");
const mysql = require("mysql2");
const nodemailer = require("nodemailer");
const bodyParser = require("body-parser");
require("dotenv").config();

const app = express();
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));

let otpCache = {}; // store OTP temporarily

// MySQL connection
const db = mysql.createConnection({
  host: "localhost",
  user: process.env.DB_USER,
  password: process.env.DB_PASS,
  database: "smartatm"
});
db.connect(err => {
  if (err) throw err;
  console.log("✅ MySQL connected");
});

// Nodemailer setup
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

// Route: Login
app.post("/login", (req, res) => {
  const { card_number, pin } = req.body;
  db.query(
    "SELECT * FROM users WHERE card_number = ? AND pin = ?",
    [card_number, pin],
    (err, results) => {
      if (err) throw err;
      if (results.length > 0) {
        const user = results[0];
        const otp = Math.floor(100000 + Math.random() * 900000);
        otpCache[user.email] = otp;

        transporter.sendMail({
          from: process.env.EMAIL_USER,
          to: user.email,
          subject: "Your Smart ATM OTP",
          text: `Your OTP is ${otp}`
        });

        res.redirect("/otp.html");
      } else {
        res.send("❌ Invalid Card Number or PIN");
      }
    }
  );
});

// Route: Verify OTP
app.post("/verify-otp", (req, res) => {
  const { email, otp } = req.body;
  if (otpCache[email] && otpCache[email].toString() === otp) {
    delete otpCache[email];
    res.redirect("/dashboard.html");
  } else {
    res.send("❌ Invalid OTP");
  }
});

// Route: Balance Enquiry
app.get("/balance/:card_number", (req, res) => {
  db.query(
    "SELECT balance FROM users WHERE card_number = ?",
    [req.params.card_number],
    (err, results) => {
      if (err) throw err;
      res.json(results[0]);
    }
  );
});

// Start server
app.listen(3000, () => {
  console.log("🚀 Server running on http://localhost:3000");
});
