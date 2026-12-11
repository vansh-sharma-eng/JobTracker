import { useEffect, useState } from "react";
import { fetchAvatarBlob } from "../api/users";

export function useAvatarUrl(hasAvatar, avatarVersion) {
  const [avatarUrl, setAvatarUrl] = useState(null);

  useEffect(() => {
    if (!hasAvatar) {
      setAvatarUrl(null);
      return undefined;
    }

    let cancelled = false;
    let objectUrl = null;

    fetchAvatarBlob()
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setAvatarUrl(objectUrl);
      })
      .catch(() => {
        if (!cancelled) setAvatarUrl(null);
      });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [hasAvatar, avatarVersion]);

  return avatarUrl;
}
