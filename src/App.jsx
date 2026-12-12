import { useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import LaunchSplash from './components/LaunchSplash.jsx'
import { Loading } from './components/ui.jsx'
import { useAuth } from './lib/store.jsx'
import Home from './pages/Home.jsx'
import { Departments, DepartmentDetail } from './pages/Departments.jsx'
import Courses from './pages/Courses.jsx'
import Course from './pages/Course.jsx'
import Lesson from './pages/Lesson.jsx'
import Exam from './pages/Exam.jsx'
import AiTeacher from './pages/AiTeacher.jsx'
import { Labs, LabDetail } from './pages/Labs.jsx'
import Studio from './pages/Studio.jsx'
import Dashboard from './pages/Dashboard.jsx'
import { Certificates, CertificateView, Verify } from './pages/Certificates.jsx'
import { Login, Register } from './pages/Auth.jsx'
import { Community, CommunityEvent } from './pages/Community.jsx'
import Profile from './pages/Profile.jsx'
import Admin from './pages/Admin.jsx'
import Files from './pages/Files.jsx'
import Instructor from './pages/Instructor.jsx'
import NotFound from './pages/NotFound.jsx'

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' })
  }, [pathname])
  return null
}

function RequireAuth({ children, roles }) {
  const { user, ready } = useAuth()
  const location = useLocation()
  if (!ready) return <Loading />
  if (!user) return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />
  if (roles && !roles.includes(user.role)) return <Navigate to="/dashboard" replace />
  return children
}

export default function App() {
  return (
    <>
      <LaunchSplash />
      <ScrollToTop />
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="departments" element={<Departments />} />
          <Route path="departments/:slug" element={<DepartmentDetail />} />
          <Route path="courses" element={<Courses />} />
          <Route path="courses/:slug" element={<Course />} />
          <Route path="lessons/:id" element={<Lesson />} />
          <Route path="courses/:slug/lessons/:id" element={<Lesson />} />
          <Route
            path="courses/:slug/exam"
            element={
              <RequireAuth>
                <Exam />
              </RequireAuth>
            }
          />
          <Route path="ai-teacher" element={<AiTeacher />} />
          <Route path="labs" element={<Labs />} />
          <Route path="labs/:labId" element={<LabDetail />} />
          <Route path="studio" element={<Studio />} />
          <Route
            path="dashboard"
            element={
              <RequireAuth>
                <Dashboard />
              </RequireAuth>
            }
          />
          <Route
            path="certificates"
            element={
              <RequireAuth>
                <Certificates />
              </RequireAuth>
            }
          />
          <Route
            path="certificates/:code"
            element={
              <RequireAuth>
                <CertificateView />
              </RequireAuth>
            }
          />
          <Route path="verify" element={<Verify />} />
          <Route path="verify/:code" element={<Verify />} />
          <Route
            path="files"
            element={
              <RequireAuth>
                <Files />
              </RequireAuth>
            }
          />
          <Route path="community" element={<Community />} />
          <Route path="community/:slug" element={<CommunityEvent />} />
          <Route path="login" element={<Login />} />
          <Route path="register" element={<Register />} />
          <Route
            path="profile"
            element={
              <RequireAuth>
                <Profile />
              </RequireAuth>
            }
          />
          <Route
            path="admin"
            element={
              <RequireAuth roles={['admin']}>
                <Admin />
              </RequireAuth>
            }
          />
          <Route
            path="instructor"
            element={
              <RequireAuth roles={['admin', 'instructor']}>
                <Instructor />
              </RequireAuth>
            }
          />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </>
  )
}
