import {useState} from 'react';

function SearchFlights() {
    const [from, setFrom] = useState('');
    const [to, setTo] = useState('');
    const [departDate, setDepartDate] = useState('');
    const [returnDate, setReturnDate] = useState('');

    const [flights, setFlights] = useState([]); // flights is an array
    const [returnFlights, setReturnFlights] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [searched, setSearched] = useState(false); // if user has searched yet
    const [tripType, setTripType] = useState('one-way');

    async function getFlights(org, dest, date) { // inside try block
        const params = new URLSearchParams({
            from: org,
            to: dest,
            date: date
        });

        const response = await fetch(
            `http://localhost:3000/flights/search?${params}`
        )
        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.error || 'couldnt search flights')
        }
        return data;
    }

    async function searchFlights(event) {
        event.preventDefault();
        if (tripType == 'round-trip' && departDate && returnDate && returnDate <= departDate) {
            setError('Return date must be after depart date')
            return;
        }
        setLoading(true);
        setError('');
        setSearched(true);

        try {
            const departData = await getFlights(from, to, departDate);
            setFlights(departData);
            if (tripType == 'round-trip') {
                const returnData = await getFlights(to, from, returnDate);
                setReturnFlights(returnData);
            }
        } catch(error) {
            console.error(error.message);
            setError(error.message)
        } finally {
            setLoading(false);
        }
    }

    return(
        <>
            <h2>Search Flights</h2>
            <label>
                Trip type:
                <select
                    value={tripType}
                    onChange={event => setTripType(event.currentTarget.value)}
                >
                    <option value="one-way">One way</option>
                    <option value="round-trip">Round trip</option>
                </select>
            </label>

            <br/>
            <form onSubmit={searchFlights}>
                <div>
                    <label> Departure city or airport: </label>
                    <input
                        type="text"
                        value={from}
                        onChange={(event)=>setFrom(event.currentTarget.value)}
                    />
                </div>

                <div>
                    <label> Destination city or airport: </label>
                    <input
                        type="text"
                        value={to}
                        onChange={(event)=>setTo(event.currentTarget.value)}
                    />
                </div>

                <div>
                    <label> Departure date: </label>
                    <input
                        type="date"
                        value={departDate}
                        onChange={(event)=>setDepartDate(event.currentTarget.value)}
                    />
                </div>

                {tripType == 'round-trip' && (
                    <div>
                        <label> Return date: </label>
                        <input
                            type="date"
                            value={returnDate}
                            onChange={(event)=>setReturnDate(event.currentTarget.value)}
                        />
                    </div>
                )}

                <button type="submit" disabled={loading}> Search </button>
            </form>

            {loading && <p> Searching... </p>}
            {error && <p>{error}</p>}
            {flights.length > 0 && (
                <div>
                    <h2> Departures </h2>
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
                                        {new Date(flight.depart_date).toLocaleDateString()} {flight.depart_time}
                                    </td>
                                    <td>
                                        {flight.arrive_airport}
                                        <br/>
                                        {new Date(flight.arrive_date).toLocaleDateString()} {flight.arrive_time}
                                    </td>
                                    <td>${flight.price}</td>
                                    <td>{flight.status}</td>
                                    <td>{flight.available_seats}</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            )}

            <h2> Arrivals </h2>
            {returnFlights.length > 0 && tripType == 'round-trip' && (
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
                            {returnFlights.map((flight) => 
                                <tr key={`${flight.airline_name},${flight.flight_number},${flight.depart_date},${flight.depart_time}`}>
                                    <td>{flight.airline_name}</td>
                                    <td>{flight.flight_number}</td>
                                    <td>
                                        {flight.depart_airport}
                                        <br/>
                                        {new Date(flight.depart_date).toLocaleDateString()} {flight.depart_time}
                                    </td>
                                    <td>
                                        {flight.arrive_airport}
                                        <br/>
                                        {new Date(flight.arrive_date).toLocaleDateString()} {flight.arrive_time}
                                    </td>
                                    <td>${flight.price}</td>
                                    <td>{flight.status}</td>
                                    <td>{flight.available_seats}</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            )}

            {!loading && !error && searched && flights.length == 0 && returnFlights.length == 0 &&  (
                <p>No matching flights found.</p>
            )}
        </>
    );
}

export default SearchFlights;