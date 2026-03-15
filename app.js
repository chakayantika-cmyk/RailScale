document.addEventListener('DOMContentLoaded', () => {
    // === DOM Elements ===
    const navLinks = document.querySelectorAll('.nav-links li');
    const views = document.querySelectorAll('.view');
    const searchForm = document.getElementById('search-form');
    const resultsContainer = document.getElementById('results-container');
    const bars = document.querySelectorAll('.bar');
    const searchBtn = document.querySelector('.search-btn');

    // === Navigation Logic ===
    navLinks.forEach(link => {
        link.addEventListener('click', () => {
            // Remove active class from all links
            navLinks.forEach(nav => nav.classList.remove('active'));
            // Add active class to clicked link
            link.classList.add('active');

            // Hide all views
            views.forEach(view => {
                view.classList.remove('active');
                setTimeout(() => view.classList.add('hidden'), 300); // Wait for fade out
            });

            // Show selected view
            const targetViewId = `view-${link.dataset.view}`;
            const targetView = document.getElementById(targetViewId);
            
            setTimeout(() => {
                targetView.classList.remove('hidden');
                targetView.classList.add('active');
                
                // Initialize map if tracking view is opened
                if (link.dataset.view === 'tracker') {
                    initMap();
                }
            }, 300);
        });
    });

    // === Search Form Logic ===
    searchForm.addEventListener('submit', (e) => {
        e.preventDefault();
        
        // Disable button, show loading state
        const originalText = searchBtn.innerHTML;
        searchBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Analyzing Segments...';
        searchBtn.style.opacity = '0.7';
        searchBtn.disabled = true;

        // Reset the bars
        bars.forEach(bar => {
            bar.style.width = '0%';
        });

        // Hide results initially
        resultsContainer.classList.add('hidden');
        resultsContainer.style.opacity = '0';

        // Simulate API call and logic processing
        setTimeout(() => {
            // Restore button
            searchBtn.innerHTML = originalText;
            searchBtn.style.opacity = '1';
            searchBtn.disabled = false;

            // Show results
            resultsContainer.classList.remove('hidden');
            
            // Trigger reflow for animation
            void resultsContainer.offsetWidth;
            
            resultsContainer.style.opacity = '1';
            resultsContainer.style.animation = 'fadeIn 0.6s ease-out forwards';

            // Animate Segment Bars
            setTimeout(() => {
                bars.forEach(bar => {
                    const targetWidth = bar.getAttribute('style').match(/width:\s*([^;]+)/)[1];
                    bar.style.width = '0%'; // Force reset
                    setTimeout(() => {
                        bar.style.width = targetWidth;
                    }, 50);
                });
            }, 300);
            
        }, 1500); // 1.5s simulated loading
    });

    // === Live Tracker & Map Logic ===
    let map = null;
    let trainMarker = null;
    let animationFrame = null;
    let progress = 0;

    // Define route coordinates: Kolkata (HWH) -> Malda Town (MLDT) -> New Jalpaiguri (NJP)
    const routeCoordinates = [
        [22.5855, 88.3421], // Howrah (approximation)
        [23.2393, 87.8512], // Burdwan
        [24.1039, 88.2435], // Rampurhat
        [25.0108, 88.1411], // Malda Town
        [25.6105, 88.1257], // Barsoi
        [26.1158, 87.9404], // Kishanganj
        [26.6958, 88.4316]  // NJP (approximation)
    ];

    function initMap() {
        if (map) {
            map.invalidateSize(); // Fix map rendering issue if container resizes
            return; // Already initialized
        }

        // Initialize Map centered roughly over West Bengal
        map = L.map('map').setView([24.6, 88.2], 7);

        // --- Define Tile Layers ---
        
        // 1. OSM Street Map (CartoDB Positron for a cleaner look that fits the app theme, or standard OSM)
        const osmStreet = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
            maxZoom: 19
        });

        // 2. Esri World Imagery (Satellite)
        const esriSatellite = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
            attribution: 'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community'
        });

        // 3. Esri World Boundaries and Places (Labels for Hybrid view)
        const esriLabels = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', {
            attribution: 'Labels &copy; Esri'
        });

        // Create Hybrid Layer Group (Satellite + Labels)
        const hybridLayer = L.layerGroup([esriSatellite, esriLabels]);

        // Default Layer: Set Hybrid as default for premium wow factor
        hybridLayer.addTo(map);

        // Layer Control
        const baseMaps = {
            "Satellite (Esri)": esriSatellite,
            "Hybrid (Esri + Labels)": hybridLayer,
            "Street Map (OSM)": osmStreet
        };

        L.control.layers(baseMaps, null, { position: 'topright' }).addTo(map);

        // --- Draw Route Polyline ---
        const routeLine = L.polyline(routeCoordinates, {
            color: '#3b82f6',
            weight: 4,
            opacity: 0.8,
            dashArray: '10, 10'
        }).addTo(map);

        // Fit bounds to polyline
        map.fitBounds(routeLine.getBounds(), { padding: [50, 50] });

        // Add Station Markers
        const stations = [
            { pos: routeCoordinates[0], name: "Kolkata (HWH)" },
            { pos: routeCoordinates[3], name: "Malda Town (Smart Switch)" },
            { pos: routeCoordinates[routeCoordinates.length - 1], name: "New Jalpaiguri (NJP)" }
        ];

        stations.forEach(station => {
            const circle = L.circleMarker(station.pos, {
                radius: 6,
                fillColor: station.name.includes('Smart') ? '#f59e0b' : '#10b981',
                color: '#fff',
                weight: 2,
                fillOpacity: 1
            }).addTo(map);
            circle.bindPopup(`<b>${station.name}</b>`);
        });

        // --- Train Marker & Animation ---
        
        // Custom train icon using HTML
        const trainIcon = L.divIcon({
            className: 'train-marker',
            html: `<div class="train-pulse"></div>`,
            iconSize: [20, 20],
            iconAnchor: [10, 10]
        });

        // Initial position
        trainMarker = L.marker(routeCoordinates[0], { icon: trainIcon }).addTo(map);

        // Pre-calculate line distances for smooth animation
        let totalDist = 0;
        const segmentDistances = [];
        
        for (let i = 0; i < routeCoordinates.length - 1; i++) {
            const p1 = map.project(routeCoordinates[i]);
            const p2 = map.project(routeCoordinates[i+1]);
            const dist = p1.distanceTo(p2);
            segmentDistances.push(dist);
            totalDist += dist;
        }

        // Animation function
        function animateTrain() {
            progress += 0.0015; // Animation speed
            if (progress > 1) progress = 0; // Loopback

            const targetDist = progress * totalDist;
            let currentDist = 0;
            let currentSegment = 0;

            for (let i = 0; i < segmentDistances.length; i++) {
                if (currentDist + segmentDistances[i] >= targetDist) {
                    currentSegment = i;
                    break;
                }
                currentDist += segmentDistances[i];
            }

            // Interpolate position within the segment
            const segmentProgress = (targetDist - currentDist) / segmentDistances[currentSegment];
            
            const lat1 = routeCoordinates[currentSegment][0];
            const lng1 = routeCoordinates[currentSegment][1];
            const lat2 = routeCoordinates[currentSegment + 1][0];
            const lng2 = routeCoordinates[currentSegment + 1][1];

            const currentLat = lat1 + (lat2 - lat1) * segmentProgress;
            const currentLng = lng1 + (lng2 - lng1) * segmentProgress;

            trainMarker.setLatLng([currentLat, currentLng]);

            animationFrame = requestAnimationFrame(animateTrain);
        }

        // Start animation
        animateTrain();
    }
});
