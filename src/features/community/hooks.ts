import { useAuth } from "@/features/auth/AuthProvider";
import { useSocial } from "@/features/social/SocialProvider";
import { onSnapshot } from "firebase/firestore";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Comment,
  Discussion,
  commentsQuery,
  countVotes,
  discussionDoc,
  latestDiscussionsQuery,
  movieDiscussionsQuery,
  voteDoc,
} from "./firestore";

const toDiscussion = (id: string, d: Partial<Discussion>): Discussion => ({
  ...(d as Discussion),
  movieId: d.movieId ?? null,
  movieTitle: d.movieTitle ?? null,
  poll: d.poll ?? null,
  mentions: d.mentions ?? [],
  commentCount: d.commentCount ?? 0,
  authorUsername: d.authorUsername ?? null,
  id,
});

export const useDiscussions = (movieId?: string) => {
  const { blocked } = useSocial();
  const [items, setItems] = useState<Discussion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  useEffect(() => {
    setLoading(true);
    return onSnapshot(
      movieId ? movieDiscussionsQuery(movieId) : latestDiscussionsQuery(),
      (snap) => {
        setItems(
          snap.docs.map((d) =>
            toDiscussion(d.id, d.data() as Partial<Discussion>),
          ),
        );
        setLoading(false);
      },
      (err) => {
        console.error("Could not load discussions", err);
        setError(true);
        setLoading(false);
      },
    );
  }, [movieId]);
  const visible = useMemo(
    () =>
      items
        .filter((d) => !blocked.has(d.authorUid))
        .sort(
          (a, b) =>
            (b.lastActivityAt?.toMillis() ?? Infinity) -
            (a.lastActivityAt?.toMillis() ?? Infinity),
        ),
    [items, blocked],
  );
  return { discussions: visible, loading, error };
};

type State =
  | { status: "loading" }
  | { status: "missing" }
  | { status: "ready"; discussion: Discussion };

export const useDiscussion = (id: string | undefined) => {
  const [state, setState] = useState<State>({ status: "loading" });
  useEffect(() => {
    if (!id) return;
    return onSnapshot(
      discussionDoc(id),
      (snap) =>
        setState(
          snap.exists()
            ? {
                status: "ready",
                discussion: toDiscussion(snap.id, snap.data()),
              }
            : { status: "missing" },
        ),
      () => setState({ status: "missing" }),
    );
  }, [id]);
  return state;
};

export const useComments = (id: string | undefined) => {
  const { blocked } = useSocial();
  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!id) return;
    return onSnapshot(
      commentsQuery(id),
      (snap) => {
        setComments(
          snap.docs.map((d) => {
            const c = d.data() as Partial<Comment>;
            return {
              ...(c as Comment),
              mentions: c.mentions ?? [],
              deleted: c.deleted ?? false,
              authorUsername: c.authorUsername ?? null,
              id: d.id,
            };
          }),
        );
        setLoading(false);
      },
      (err) => {
        console.error("Could not load comments", err);
        setLoading(false);
      },
    );
  }, [id]);
  return {
    comments: useMemo(
      () => comments.filter((c) => !blocked.has(c.authorUid)),
      [comments, blocked],
    ),
    loading,
  };
};

/** Your vote (live) and the tallies, recounted on the server whenever anyone's vote you can see changes. */
export const usePoll = (discussion: Discussion | null) => {
  const { user } = useAuth();
  const [mine, setMine] = useState<number | null>(null);
  const [counts, setCounts] = useState<number[] | null>(null);
  const options = discussion?.poll?.length ?? 0;
  const id = discussion?.id;

  const refresh = useCallback(() => {
    if (!id || !options) return;
    countVotes(id, options)
      .then(setCounts)
      .catch((err) => console.error("Could not count votes", err));
  }, [id, options]);

  useEffect(() => refresh(), [refresh]);

  useEffect(() => {
    if (!id || !options || !user) {
      setMine(null);
      return;
    }
    return onSnapshot(
      voteDoc(id, user.uid),
      (snap) => {
        setMine(snap.exists() ? (snap.data().option as number) : null);
        refresh();
      },
      () => setMine(null),
    );
  }, [id, options, user, refresh]);

  return { mine, counts, refresh };
};
