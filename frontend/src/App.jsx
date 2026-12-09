import {useState, useEffect} from 'react';
import AuthForms from './AuthForms';
import ViewFlights from './ViewFlights';
import SearchFlights from './SearchFlights';
import ReviewFlights from './ReviewFlights';
import StaffDashboard from './StaffDashboard';

function App() {
  const [user, setUser] = useState(null);
  const [checkLoggedIn, setCheckLoggedIn] = useState(true);
  const [refreshView, setRefreshView] = useState(0);

  useEffect(() => {
    checkLogin();
  }, []);

  // checkLogin
  async function checkLogin() {
    try {
      const response = await fetch(
        `http://localhost:3000/auth/me`,
        {
          credentials: 'include'
        }
      );

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'couldnt verify login')
      }

      if (data.loggedIn) {
        setUser(data); // data has username and role
      } else {
        setUser(null);
      }
    } catch(error) {
      console.error(error.message);
      setUser(null);
    } finally {
      setCheckLoggedIn(false);
    }
  }

  async function handleLogout() {
    try {
      const response = await fetch(
        'http://localhost:3000/logout',
        {
          method: 'POST',
          credentials: 'include'
        }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'couldnt logout user')
      }

      setUser(null);
    } catch(error){
      console.error(error.message);
    }
  }
  
  if (checkLoggedIn) {
    return <p> Checking login... </p>
  }

  if (user == null) { 
    return (
      <>
        <h1> Airline Reservation System </h1>
        <AuthForms onLoginSuccess={checkLogin}/>
        <SearchFlights user={user}/>
      </>
    );
  }

  if (user.role == 'customer') {
    return (
      <>
        <h1> Customer homepage </h1>
        <p> Welcome, {user.username}! </p>
        <ViewFlights refresh={refreshView}/>
        <ReviewFlights/>
        <SearchFlights 
          user={user} 
          purchaseSuccess={() => setRefreshView(prev=>prev+1)}/>
        <button onClick={handleLogout}> Logout </button>
      </>
    );
  }

  if (user.role == 'staff') {
    return (
      <>
        <h1> Staff homepage </h1>
        <p> Welcome, {user.username}! </p>
        <StaffDashboard/>
        <br/>
        <button onClick={handleLogout}> Logout </button>
      </>
    );
  }

} // App

export default App
