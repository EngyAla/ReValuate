export function getApiErrorMessage(error) {
  if (error?.code === "HTTPS_REQUIRED") {
    return "This feature is paused because the API URL does not use HTTPS. HTTPS is required before sending account data or tokens.";
  }

  const responseData = error?.response?.data;
  if (typeof responseData?.message === "string" && responseData.message.trim()) {
    return responseData.message;
  }

  if (typeof responseData?.error?.message === "string") {
    return responseData.error.message;
  }

  if (Array.isArray(responseData?.errors)) {
    const messages = responseData.errors
      .map((item) => item?.message || item?.description)
      .filter(Boolean);
    if (messages.length) {
      return messages.join(" ");
    }
  }

  if (error?.response) {
    return `The request failed with status ${error.response.status}.`;
  }

  if (error?.request) {
    return "The API could not be reached. Check the connection and try again.";
  }

  return error?.message || "Something went wrong. Please try again.";
}
