import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../App.jsx";
import { api } from "../api.js";
import { Card, Error, grid, muted } from "../components/ui.jsx";

export default function Dashboard() {
  const { user } = useAuth();
  const [streak, setStreak] = useState(null);
  const [badges, setBadges] = useState([]);
  const [requests, setRequests] = useState([]);
  const [error, setError] = useState(null);

  useEffect(() => {
    Promise.all([
      api("/streak/"),
      api("/achievements/"),
      api("/swap-requests/?status=PENDING"),
    ])
      .then(([streakData, achievementData, requestData]) => {
        setStreak(streakData);
        setBadges(achievementData.filter((a) => a.earned_at));
        setRequests(requestData);
      })
      .catch(setError);
  }, []);

  return (
    <>
      <h1>Welcome, {user.username}</h1>
      <Error error={error} />
      <div className={`${grid} mt-4 mb-8`}>
        <Card title="Your streak">
          <p className="m-0 text-[clamp(1.8rem,6vw,2.6rem)] font-bold">
            {streak?.current_count ?? "-"}
            <span className={muted}> weeks</span>
          </p>
          <p className={muted}>
            Longest: {streak?.longest_count ?? "-"} weeks. Complete a session
            each week to keep it alive.
          </p>
        </Card>
        <Card title="Achievements">
          <p className="m-0 text-[clamp(1.8rem,6vw,2.6rem)] font-bold">
            {badges.length}
            <span className={muted}> earned</span>
          </p>
          <p className={muted}>
            {badges.map((b) => b.name).join(", ") || "None yet."}
          </p>
          <Link to="/achievements">See all badges</Link>
        </Card>
        <Card title="Pending swap requests">
          <p className="m-0 text-[clamp(1.8rem,6vw,2.6rem)] font-bold">
            {requests.length}
          </p>
          <p className={muted}>Requests waiting for an answer.</p>
          <Link to="/requests">Open requests</Link>
        </Card>
        <Card title="Quick actions">
          <ul>
            <li>
              <Link to="/offers">Post a skill you can teach</Link>
            </li>
            <li>
              <Link to="/needs">Post a skill you want to learn</Link>
            </li>
            <li>
              <Link to="/matches">See AI matches</Link>
            </li>
            <li>
              <Link to="/sessions">Check your sessions</Link>
            </li>
          </ul>
        </Card>
      </div>
    </>
  );
}
