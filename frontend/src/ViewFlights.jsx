import {useState, useEffect} from 'react';

function ViewFlights({refresh}) {
    const [flights, setFlights] = useState([]); // flights is an array
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    async function getFlights() {
        try {
            const result = await fetch(
                `http://localhost:3000/customer/flights`,
                {
                    credentials: 'include'
                }
            );

            const data = await result.json();
            if (!result.ok) {
                throw new Error(data.error || 'couldnt retrieve flights');
            }
            setFlights(data);
        } catch(error) {
            console.error(error.message);
            setError(error.message);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        getFlights();
    }, [refresh])

    if (loading) {
        return <p> Loading flights... </p>
    }
    if (error) {
        return <p> {error} </p>
    }

    return (
        <>
            <h2> My Flights </h2>
            {flights.length == 0 ? (
                <p> You have not purchased any tickets yet </p>
            ) : (
                <table border="1" cellPadding="10">
                    <thead>
                        <tr>
                            <th>Ticket ID</th>
                            <th>Airline</th>
                            <th>Flight Number</th>
                            <th>Departure Date</th>
                            <th>Departure Time</th>
                            <th>Flight Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        {flights.map((flight) => (
                            <tr key={flight.id}>
                                <td>{flight.id}</td>
                                <td>{flight.airline_name}</td>
                                <td>{flight.flight_number}</td>
                                <td>{new Date(flight.depart_date).toLocaleDateString()}</td>
                                <td>{flight.depart_time}</td>
                                <td>{flight.status}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )
            }
        </>
    );
}

export default ViewFlights;