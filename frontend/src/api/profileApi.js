import api from "./axiosInstance";

function getData(response) {
  return response.data?.data;
}

export async function getProfile() {
  return getData(await api.get("/users/me"));
}

export async function updateProfile(changes) {
  return getData(await api.patch("/users/me", changes));
}

export async function uploadProfileImage(file) {
  const body = new FormData();
  body.append("file", file);
  return getData(await api.post("/users/me/avatar", body));
}

export async function removeProfileImage() {
  return getData(await api.delete("/users/me/avatar"));
}
