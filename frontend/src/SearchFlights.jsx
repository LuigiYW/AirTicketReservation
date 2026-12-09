import {useState} from 'react';

function SearchFlights({user, purchaseSuccess}) {
    // used to find flights
    const [from, setFrom] = useState('');
    const [to, setTo] = useState('');
    const [departDate, setDepartDate] = useState('');
    const [returnDate, setReturnDate] = useState('');

    // used to display departing (and returning) flights
    const [tripType, setTripType] = useState('one-way');
    const [flights, setFlights] = useState([]); // flights is an array
    const [returnFlights, setReturnFlights] = useState([]);

    //general use
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [searched, setSearched] = useState(false); // if user has searched yet

    // selecting flights / payment
    const [selectedFlights, setSelectedFlights] = useState([]);
    const [purchaseLoading, setPurchaseLoading] = useState(false);
    const [purchaseError, setPurchaseError] = useState('');
    const [purchaseMessage, setPurchaseMessage] = useState('');

    //navbar


    // selecting flights
    function getFlightKey(flight) {
        return `${flight.airline_name},${flight.flight_number},${flight.depart_date},${flight.depart_time}`
    }
    function isSelected(flight) {
        return selectedFlights.some(
            selected => getFlightKey(selected) == getFlightKey(flight)
        );
    }
    function toggleFlight(flight) {
        if (isSelected(flight)) {
            setSelectedFlights(previous =>
                previous.filter(
                    selected => getFlightKey(selected) != getFlightKey(flight)
                )
            );
        } else {
            setSelectedFlights(previous => [...previous, flight]);
        }
    }

    // updated every time selected is uchanged
    const totalPrice = selectedFlights.reduce(
        (total, flight) => total + Number(flight.price),
        0
    );

    //purchase flights
    async function purchaseFlights(event) {
        event.preventDefault();

        if (selectedFlights.length == 0) {
            setPurchaseError('Please select at least one flight');
            return;
        }
        setPurchaseLoading(true);
        setPurchaseError('');
        setPurchaseMessage('');
        const formData = new FormData(event.currentTarget);
        const paymentData = Object.fromEntries(formData.entries());

        try {
            const response = await fetch(
                `http://localhost:3000/customer/purchase`,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    credentials: 'include',
                    body: JSON.stringify({
                        flights: selectedFlights,
                        ...paymentData
                    })
                }
            );

            const data = await response.json();
            if (!response.ok) {
                throw new Error(data.error || 'couldnt purchase flights');
            }
            setPurchaseMessage(data.message);

            // goes thorugh each flight and updates its seats
            function updateSeats(list) {
                return list.map(flight => {
                    const purchased = data.purchased.find(
                        item => getFlightKey(item) == getFlightKey(flight)
                    );
                    return purchased ? {...flight, available_seats: purchased.seats_left} :
                        flight;
                })
            }

            setFlights(previous => updateSeats(previous));
            setReturnFlights(previous => updateSeats(previous));
            setSelectedFlights([]);
            if (purchaseSuccess) { // to refresh ViewFlights
                purchaseSuccess();
            }
        } catch(error) {
            console.error(error.message);
            setPurchaseError(error.message);
        } finally {
            setPurchaseLoading(false);
        }
    }

    // retrieving flights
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
        
        setError('');
        setFlights([]);
        setReturnFlights([]);
        setSelectedFlights([]);
        setPurchaseError('');
        setPurchaseMessage('');
        if (tripType == 'round-trip' && departDate && returnDate && returnDate <= departDate) {
            setError('Return date must be after depart date')
            return;
        }
        setLoading(true);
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
                                {user && user.role == 'customer' && (
                                    <th>Select</th>
                                )}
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
                                    {user && user.role == 'customer' && (
                                        <td>
                                            <button
                                                disabled={!isSelected(flight) && Number(flight.available_seats)<=0}
                                                onClick={() => toggleFlight(flight)}
                                            >
                                                {isSelected(flight) ? 'Remove' : 'Select'}
                                            </button>
                                        </td>
                                    )}
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            )}

            {returnFlights.length > 0 && tripType == 'round-trip' && (
                <div>
                    <h2> Arrivals </h2>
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
                                {user && user.role == 'customer' && (
                                    <th>Select</th>
                                )}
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
                                    {user && user.role == 'customer' && (
                                        <td>
                                            <button
                                                disabled={!isSelected(flight) && Number(flight.available_seats)<=0}
                                                onClick={() => toggleFlight(flight)}
                                            >
                                                {isSelected(flight) ? 'Remove' : 'Select'}
                                            </button>
                                        </td>
                                    )}
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            )}

            {!loading && !error && searched && flights.length == 0 && (
                <p>No departing flights found.</p>
            )}
            {!loading && !error && searched && tripType == 'round-trip' && returnFlights.length == 0 &&  (
                <p>No arriving flights found.</p>
            )}

            {selectedFlights.length > 0 && (
                <div>
                    <h2> Selected Flights </h2>
                    <table border="1" cellPadding="10">
                        <thead>
                            <tr>
                                <th>Airline</th>
                                <th>Flight Number</th>
                                <th>Departure</th>
                                <th>Arrival</th>
                                <th>Price</th>
                                <th></th>
                            </tr>
                        </thead>

                        <tbody>
                            {selectedFlights.map((flight) => 
                                <tr key={getFlightKey(flight)}>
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
                                    <td>
                                        <button
                                            disabled={!isSelected(flight) && Number(flight.available_seats)<=0}
                                            onClick={() => toggleFlight(flight)}
                                        >
                                            {isSelected(flight) ? 'Remove' : 'Select'}
                                        </button>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                    
                    <h3>Total: ${totalPrice}</h3>

                    <h3>Payment information</h3>
                    <form onSubmit={purchaseFlights}>
                        <div>
                            <label>
                                Card Type:
                                <select
                                    name="card_type"
                                    defaultValue="Credit"
                                >
                                    <option value="Credit">Credit</option>
                                    <option value="Debit">Debit</option>
                                </select>
                            </label>
                        </div>
                        <div>
                            <label>
                                Card number:
                                <input
                                    name="card_number"
                                    type="text"
                                    required
                                />
                            </label>
                        </div>
                        <div>
                            <label>
                                Name on card:
                                <input
                                    name="card_name"
                                    type="text"
                                    required
                                />
                            </label>
                        </div>
                        <div>
                            <label>
                                Expiration date:
                                <input
                                    name="expiration"
                                    type="date"
                                    required
                                />
                            </label>
                        </div>

                        <button type="submit" disabled={purchaseLoading}>
                            {purchaseLoading ? 'Purchasing...' : 'Purchase'}
                        </button>
                    </form>

                    {purchaseError && <p>{purchaseError}</p>}
                    {purchaseMessage && <p>{purchaseMessage}</p>}
                </div>
            )}
        </>
    );
}

export default SearchFlights;