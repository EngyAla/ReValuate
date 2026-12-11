import { useEffect, useRef, useState } from "react";
import "./profileOverview.css";

export default function ProfileOverview({
  profile,
  onSaveProfile,
  onUploadImage,
  onRemoveImage,
  onLogout,
  onOpenHistory,
  onOpenProducts,
  onOpenSavedProducts,
  loading = false,
  errorMessage = "",
  onRetry,
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(profile);
  const [selectedImage, setSelectedImage] = useState(null);
  const [imagePreview, setImagePreview] = useState("");
  const previewUrlRef = useRef("");
  const [imageError, setImageError] = useState("");
  const [imageMessage, setImageMessage] = useState("");
  const [imageLoading, setImageLoading] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileMessage, setProfileMessage] = useState("");
  const [logoutLoading, setLogoutLoading] = useState(false);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

  const clearImagePreview = () => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = "";
    setImagePreview("");
  };

  const openEditor = () => {
    setDraft(profile);
    setProfileError("");
    setProfileMessage("");
    setEditing(true);
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    setProfileLoading(true);
    setProfileError("");
    setProfileMessage("");

    try {
      await onSaveProfile({
        fullName: draft.fullName.trim(),
        email: draft.email.trim(),
        city: (draft.city || "").trim() || null,
      });
      setProfileMessage("Profile details updated.");
      setEditing(false);
    } catch (saveError) {
      setProfileError(saveError.message || "Unable to update your profile.");
    } finally {
      setProfileLoading(false);
    }
  };

  const selectImage = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    setImageError("");
    setImageMessage("");
    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      clearImagePreview();
      setSelectedImage(null);
      setImageError("Choose a JPG, PNG or WebP image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      clearImagePreview();
      setSelectedImage(null);
      setImageError("The image must be 5 MB or smaller.");
      return;
    }

    clearImagePreview();
    previewUrlRef.current = URL.createObjectURL(file);
    setImagePreview(previewUrlRef.current);
    setSelectedImage(file);
  };

  const uploadImage = async () => {
    if (!selectedImage) return;
    setImageLoading(true);
    setImageError("");
    setImageMessage("");

    try {
      await onUploadImage(selectedImage);
      clearImagePreview();
      setSelectedImage(null);
      setImageMessage("Profile image updated.");
    } catch (uploadError) {
      setImageError(uploadError.message || "Unable to upload this image.");
    } finally {
      setImageLoading(false);
    }
  };

  const removeImage = async () => {
    setImageLoading(true);
    setImageError("");
    setImageMessage("");

    try {
      await onRemoveImage();
      clearImagePreview();
      setSelectedImage(null);
      setImageMessage("Profile image removed.");
    } catch (removeError) {
      setImageError(removeError.message || "Unable to remove the image.");
    } finally {
      setImageLoading(false);
    }
  };

  const logout = async () => {
    setLogoutLoading(true);
    try {
      await onLogout();
    } finally {
      setLogoutLoading(false);
    }
  };

  return (
    <main className="profile-overview-page">
      <header className="profile-overview-heading">
        <h1>Your wardrobe. Your world.</h1>
        <p>Manage your products, evaluations and account details.</p>
      </header>

      <div className="profile-overview-layout">
        <nav className="profile-side-nav" aria-label="Profile sections">
          <a href="#profile-overview" aria-current="page">Overview</a>
          <button type="button" onClick={onOpenHistory}>Prediction History</button>
          <button type="button" onClick={onOpenSavedProducts}>Saved Products</button>
          <button type="button" onClick={onOpenProducts}>My Products</button>
          <a href="#account-settings">Account settings</a>
          <button type="button" onClick={logout} disabled={logoutLoading}>
            {logoutLoading ? "Signing out..." : "Logout"}
          </button>
        </nav>

        <div className="profile-overview-content">
          {loading && <p className="profile-feedback" role="status">Loading your profile...</p>}
          {errorMessage && (
            <div className="profile-feedback profile-feedback-error" role="alert">
              <p>{errorMessage}</p>
              {onRetry && <button type="button" onClick={onRetry}>Try again</button>}
            </div>
          )}
          {profileError && <p className="profile-feedback profile-feedback-error" role="alert">{profileError}</p>}
          {profileMessage && <p className="profile-feedback profile-feedback-success" role="status">{profileMessage}</p>}

          <section className="profile-identity-card" id="profile-overview">
            {imagePreview || profile.profileImageUrl ? (
              <img src={imagePreview || profile.profileImageUrl} alt="Profile" />
            ) : (
              <div className="profile-image-placeholder" aria-hidden="true">
                {(profile.fullName || "R").slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="profile-identity-details">
              <h2>{profile.fullName || "Your profile"}</h2>
              <p>{profile.email || "Email not available"} · {profile.city || "City not set"}</p>
              <span>Buyer &amp; seller</span>
            </div>
            <button type="button" onClick={openEditor}>Edit profile</button>
          </section>

          <section className="profile-image-management" aria-label="Profile image">
            <h2>Profile image</h2>
            <p>JPG, PNG or WebP · Up to 5 MB. Preview your selection before uploading.</p>
            <div className="profile-image-actions">
              <label className="profile-image-select">
                Choose image
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={selectImage}
                />
              </label>
              <button
                type="button"
                disabled={!selectedImage || imageLoading}
                onClick={uploadImage}
              >
                {imageLoading ? "Saving..." : "Upload image"}
              </button>
              {profile.profileImageUrl && (
                <button
                  type="button"
                  disabled={imageLoading}
                  onClick={removeImage}
                >
                  Remove image
                </button>
              )}
            </div>
            {selectedImage && <p className="profile-image-filename">{selectedImage.name}</p>}
            {imageError && <p className="profile-feedback profile-feedback-error" role="alert">{imageError}</p>}
            {imageMessage && <p className="profile-feedback profile-feedback-success" role="status">{imageMessage}</p>}
          </section>

          <section className="profile-shortcuts" aria-label="Profile shortcuts">
            <article>
              <h2>Prediction History</h2>
              <p>Review your price and usage evaluations.</p>
              <button type="button" onClick={onOpenHistory}>Open</button>
            </article>
            <article>
              <h2>My Products</h2>
              <p>View, edit and evaluate your products.</p>
              <button type="button" onClick={onOpenProducts}>Open</button>
            </article>
          </section>

          <section className="profile-account-settings" id="account-settings">
            <h2>Account settings</h2>
            <div>
              <p>Name · Email · Profile image</p>
              <button type="button" onClick={openEditor}>Manage settings</button>
            </div>
          </section>

          <button
            className="profile-logout-button"
            type="button"
            disabled={logoutLoading}
            onClick={logout}
          >
            {logoutLoading ? "Signing out..." : "Logout"}
          </button>
        </div>
      </div>

      {editing && (
        <div
          className="profile-editor-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setEditing(false);
            }
          }}
        >
          <form
            className="profile-editor-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="profile-editor-title"
            onSubmit={saveProfile}
          >
            <h2 id="profile-editor-title">Manage profile settings</h2>
            <label>
              Name
              <input
                value={draft.fullName || ""}
                onChange={(event) => setDraft({ ...draft, fullName: event.target.value })}
                required
              />
            </label>
            <label>
              Email
              <input
                type="email"
                value={draft.email || ""}
                onChange={(event) => setDraft({ ...draft, email: event.target.value })}
                required
              />
            </label>
            <label>
              Location
              <input
                value={draft.city || ""}
                onChange={(event) => setDraft({ ...draft, city: event.target.value })}
              />
            </label>
            {profileError && <p className="profile-feedback profile-feedback-error" role="alert">{profileError}</p>}
            <div className="profile-editor-actions">
              <button type="button" onClick={() => setEditing(false)}>Cancel</button>
              <button type="submit" disabled={profileLoading}>
                {profileLoading ? "Saving..." : "Save changes"}
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
