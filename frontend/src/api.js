
import axios from "axios";

const api = axios.create({
  baseURL: "http://51.21.15.38/api/v1",
  headers: {
    "Content-Type": "application/json",
  },
});

export default api;
