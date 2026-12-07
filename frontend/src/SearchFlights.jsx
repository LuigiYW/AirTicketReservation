import {useState} from 'react';

function SearchFlights() {
    const [from, setFrom] = useState('');
    const [to, setTo] = useState('');
    const [date, setDate] = useState('');

    const [flights, setFlights] = useState([]); // flights is an array
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [searched, setSearched] = useState(false);

    async function searchFlights(event) {
        event.preventDefault();
        setLoading(true);
        setError('');
        setFlights([]);
        setSearched(true);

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

    return(
        <>
            <form onSubmit={searchFlights}>
                <div>
                    <label> Departure city or airport: </label>
                    <input
                        type="text"
                        value={from}
                        onChange={(event)=>setFrom(event.currentTarget.value)}
                        required
                    />
                </div>

                <div>
                    <label> Destination city or airport: </label>
                    <input
                        type="text"
                        value={to}
                        onChange={(event)=>setTo(event.currentTarget.value)}
                        required
                    />
                </div>

                <div>
                    <label> Departure date: </label>
                    <input
                        type="date"
                        value={date}
                        onChange={(event)=>setDate(event.currentTarget.value)}
                        required
                    />
                </div>

                <button type="submit"> Search </button>
            </form>

            {loading && <p> Searching... </p>}
            {error && <p>{error}</p>}
            {flights.length > 0 && (
                <div>
                    <table border="1" cellPadding="10">
                        <thead>
                            <tr>
                                <th>Airline</th>
                                <th>Flight Number</th>
                                <th>Departure</th>
                                <th>Arrival</th>
                                <th>Price</th>
                                <th>Status</th>
                                <th>Seats Available</th>
                            </tr>
                        </thead>

                        <tbody>
                            {flights.map((flight) => 
                                <tr key={`${flight.airline_name},${flight.flight_number},${flight.depart_date},${flight.depart_time}`}>
                                    <td>{flight.airline_name}</td>
                                    <td>{flight.flight_number}</td>
                                    <td>
                                        {flight.depart_airport}
                                        <br/>
                                        {flight.depart_date} {flight.depart_time}
                                    </td>
                                    <td>
                                        {flight.arrive_airport}
                                        <br/>
                                        {flight.arrive_date} {flight.arrive_time}
                                    </td>
                                    <td>${flight.price}</td>
                                    <td>{flight.status}</td>
                                    <td>{flight.seats_available}</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            )}

            {!loading && !error && searched && flights.length == 0 && (
                <p>No matching flights found.</p>
            )}
        </>
    );
}

export default SearchFlights;