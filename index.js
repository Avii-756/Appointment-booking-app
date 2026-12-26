import dotenv from "dotenv";

dotenv.config({
    path: "./.env",
});

let myusername = process.env.user;
console.log("Start the backend");
console.log("Username:", myusername);