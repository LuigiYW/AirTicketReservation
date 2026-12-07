import {useState, useEffect} from 'react';
import AuthForms from './AuthForms';

function App() {
  const [user, setUser] = useState(null);
  const [checkLoggedIn, setCheckLoggedIn] = useState(true);
  //form inputs
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [date, setDate] = useState('');

  // results
  const [flights, setFlights] = useState([]); // flights is an array
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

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
      console.error(error);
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
      console.error(error);
    }
  }

  // searchFlights
  async function searchFlights(event) {
    event.preventDefault();
    setLoading(true);
    setError('');

    try {
      const params = new URLSearchParams({
        from: from,
        to: to,
        date: date
      });

      const response = await fetch(
        `http://localhost:3000/flights/search?${params}`
      )
      const data = await response.json();
      if (!response.ok) {
          throw new Error(data.error || 'couldnt search flights')
      }
      setFlights(data);
    } // try
    catch(error) {
      setError(error.message)
    }
    finally {
      setLoading(false);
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

        <h2> search for flights </h2>
        <form onSubmit={searchFlights}>
          <div>
            From:
            <input
              type="text"
              value={from}
              onChange={(event) => setFrom(event.target.value)}
              placeholder="Departure airport"
              required
            />
          </div>

          <div>
            To:
            <input
              type="text"
              value={to}
              onChange={(event) => setTo(event.target.value)}
              placeholder="Arrival airport"
              required
            />
          </div>

          <div>
            Departure Date:
            <input
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              required
            />
          </div>

          <button type="submit">Search</button>
        </form>

        <h2> Available flights </h2>
        {loading ? <p>loading...</p> : null}
        {error ? <p>Error: {error}</p> : null}

        {!loading && !error && flights.length == 0 && (
          <p> No flights found </p>
        )}

        {!loading && !error && flights.length > 0 && (
          (
          <ul>
            {flights.map((flight, index) => (
              <li key={index}>
                Flight {flight.flight_number}: {flight.status} <br/>
                Departure Time: {new Date(flight.depart_date).toLocaleDateString()}, {flight.depart_time} <br/>
                Arrival Time: {new Date(flight.arrive_date).toLocaleDateString()}, {flight.arrive_time} <br/>
                From {flight.depart_airport} To {flight.arrive_airport}
              </li>
            ))}
          </ul>
          )
        )}
      </>
    )
  }

  if (user.role == 'customer') {
    return (
      <>
        <h1> Customer homepage </h1>
        <p> Welcome, {user.username}! </p>
        <button onClick={handleLogout}> Logout </button>
      </>
    )
  }

  if (user.role == 'staff') {
    return (
      <>
        <h1> Staff homepage </h1>
        <p> Welcome, {user.username}! </p>
        <button onClick={handleLogout}> Logout </button>
      </>
    )
  }

} // APp

export default App
