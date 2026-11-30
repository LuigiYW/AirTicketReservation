import {useState, useEffect} from 'react';

function App() {
  const [flights, setFlights] = useState([]); // flights is an array
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function getFlights() {
      try {
        const response = await fetch(
          'http://localhost:3000/flights'
        );
        if (!response.ok) {
          throw new Error('couldnt get flights')
        }
        const data = await response.json();
        setFlights(data); // data is an array
      }
      catch(error) {
        setError(error.message)
      }
      finally {
        setLoading(false);
      }
    }
    getFlights(); 
  }, [])

  if (loading) return <p>loading</p>;
  if (error) return <p> {error} </p>;
  
  return (
    <>
      <h2> Testing Flights</h2>
      {flights.length == 0 ? (
        <p> no flights </p>) :
        (
        <ul>
          {flights.map((flight, index) => (
            <li key={index}> Flight {flight.flight_number} {'-'} {flight.status} </li>
          ))}
        </ul>
        )
      }
    </>
  )
}

export default App
