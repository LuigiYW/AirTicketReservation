import {useState, useEffect} from 'react';
import AuthForms from './AuthForms';

function App() {
  //form inputs
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [date, setDate] = useState('');

  // results
  const [flights, setFlights] = useState([]); // flights is an array
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function getFlights() {
      try {
        const response = await fetch(
          'http://localhost:3000/flights'
        );
        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.error || 'couldnt get flights')
        }
        setFlights(data); // data is an array
      } // try
      catch(error) {
        setError(error.message)
      }
      finally {
        setLoading(false);
      }
    }
    getFlights(); 
  }, [])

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
      setFlights(data);
      if (!response.ok) {
          throw new Error(data.error || 'couldnt search flights')
      }
    } // try
    catch(error) {
      setError(error.message)
    }
    finally {
      setLoading(false);
    }
  }
  
  return (
    <>
      <h2> Testing Flights</h2>
      <AuthForms/>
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

export default App
