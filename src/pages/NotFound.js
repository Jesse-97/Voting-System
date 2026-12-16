import React, { useEffect } from "react";
import { Link } from "react-router-dom";
import AuthLayout from "./AuthLayout.js";

export default function NotFound() {
  useEffect(() => {
    document.title = "Page not found · Vision";
  }, []);
  return (
    <AuthLayout title="Page not found" subtitle="The link may be broken or the page was moved." footer={<Link to="/">Back to Vision</Link>}>
      <div />
    </AuthLayout>
  );
}
