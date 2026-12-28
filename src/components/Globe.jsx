import { useContext, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import {
  geoBounds,
  geoCentroid,
  geoContains,
  geoDistance,
  geoGraticule10,
  geoInterpolate,
  geoOrthographic,
  geoPath,
} from "d3-geo";
import { feature } from "topojson-client";
import { ThemeContext } from "../context/AppContext";
import Icon from "./Icon";

const MIN_ZOOM = 1;
const MAX_ZOOM = 8;
const HALF_PI = Math.PI / 2;

const regionCenters = {
  Africa: [18, 3],
  Americas: [-80, 12],
  Asia: [88, 32],
  Europe: [16, 50],
  Oceania: [150, -18],
  Antarctic: [0, -80],
};

// Kept outside the component so that Back returns to the same view.
const view = { center: [17, 32], zoom: 1, selected: null, touched: false };

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

// The smallest known circle around a shape, to skip shapes on the far side.
const cap = (shape) => {
  const middle = geoCentroid(shape);
  const points = shape.geometry.coordinates.flat(
    shape.geometry.type === "Polygon" ? 1 : 2,
  );
  const reach = Math.max(...points.map((point) => geoDistance(middle, point)));
  return { middle, reach };
};

const loadGlobe = async () => {
  const { data } = await axios.get("/data/globe.json");
  const { topology, coarse, dots } = data;
  // Fewer points, drawn while the globe is moving.
  const coarseById = new Map(
    feature(coarse, coarse.objects.countries).features.map((s) => [s.id, s]),
  );
  const { countries } = topology.objects;
  const shapes = feature(topology, countries).features.map((shape) => ({
    ...shape,
    bounds: geoBounds(shape),
    ...cap(shape),
    coarse: coarseById.get(shape.id) ?? shape,
  }));
  return {
    shapes,
    dots: dots.map(([id, lon, lat]) => ({ id, point: [lon, lat] })),
  };
};

const inBounds = ([[west, south], [east, north]], [lon, lat]) =>
  lat >= south - 0.5 &&
  lat <= north + 0.5 &&
  (west <= east ? lon >= west && lon <= east : lon >= west || lon <= east);

// Where to turn, and how far to zoom in, to show one country well.
const viewOf = (globe, id) => {
  const dot = globe.dots.find((d) => d.id === id);
  if (dot) return { center: dot.point, zoom: 4 };

  const shape = globe.shapes.find((s) => s.id === id);
  if (!shape) return null;
  // Aim at the largest part, so France is not pulled towards its islands.
  const { type, coordinates } = shape.geometry;
  const parts = (type === "Polygon" ? [coordinates] : coordinates).map(
    (part) => ({ type: "Polygon", coordinates: part }),
  );
  const size = (part) => {
    const [[w, s], [e, n]] = geoBounds(part);
    return geoDistance([w, s], [e, n]);
  };
  const main = parts.reduce((a, b) => (size(b) > size(a) ? b : a));
  return {
    center: geoCentroid(main),
    zoom: clamp(0.75 / size(main), 1, 4),
  };
};

const Globe = ({ countries, visibleIds, region, soleMatch }) => {
  const { theme } = useContext(ThemeContext);
  const canvasRef = useRef(null);
  const engine = useRef(null);
  const [selectedId, setSelectedId] = useState(view.selected);
  const [zoomLevel, setZoomLevel] = useState(view.zoom);

  const { data: globe, isError } = useQuery({
    queryKey: ["globe"],
    queryFn: loadGlobe,
  });

  // The drawing loop reads the latest props from here.
  const scene = useRef({});
  scene.current = { visibleIds, selectedId };

  useEffect(() => {
    view.selected = selectedId;
    engine.current?.redraw();
  }, [selectedId, visibleIds]);

  useEffect(() => {
    if (!globe) return;

    const canvas = canvasRef.current;
    const context = canvas.getContext("2d");
    const projection = geoOrthographic().clipAngle(90).precision(0);
    const path = geoPath(projection, context);
    const graticule = geoGraticule10();
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const regionById = new Map(countries.map((c) => [c.cca2, c.region]));

    const css = getComputedStyle(document.documentElement);
    const color = (name) => css.getPropertyValue(`--${name}`).trim();
    const colors = {
      ink: color("ink"),
      ocean: color("ocean"),
      oceanEdge: color("ocean-edge"),
      grid: color("globe-grid"),
      border: color("globe-border"),
      faded: color("globe-faded"),
    };
    const tint = (id) =>
      color((regionById.get(id) ?? "Antarctic").toLowerCase());
    const tints = new Map(
      [...globe.shapes, ...globe.dots].map(({ id }) => [id, tint(id)]),
    );

    let size = 0;
    let frame = 0;
    let lastTime = 0;
    let hovered = null;
    let turn = null; // a running animation to another view
    let spin = null; // leftover speed after a drag, in pixels per ms
    let onScreen = true;
    let drag = null;

    const place = () =>
      projection
        .translate([size / 2, size / 2])
        .scale((size / 2 - 10) * view.zoom)
        .rotate([-view.center[0], -view.center[1]]);

    const isLit = (id) => scene.current.visibleIds.has(id);
    const isFacing = (point) => geoDistance(point, view.center) < HALF_PI;

    const draw = (moving) => {
      const useCoarse = moving && view.zoom < 2;
      place();
      const middle = size / 2;
      const radius = projection.scale();
      context.clearRect(0, 0, size, size);

      const ocean = context.createRadialGradient(
        middle - radius * 0.35,
        middle - radius * 0.4,
        radius * 0.1,
        middle,
        middle,
        radius,
      );
      ocean.addColorStop(0, colors.ocean);
      ocean.addColorStop(1, colors.oceanEdge);
      context.beginPath();
      path({ type: "Sphere" });
      context.fillStyle = ocean;
      context.fill();

      context.beginPath();
      path(graticule);
      context.strokeStyle = colors.grid;
      context.lineWidth = 0.7;
      context.stroke();

      const batches = new Map();
      globe.shapes.forEach((shape) => {
        const nearest = geoDistance(shape.middle, view.center) - shape.reach;
        if (nearest > HALF_PI) return;
        const fill = isLit(shape.id) ? tints.get(shape.id) : colors.faded;
        if (!batches.has(fill)) batches.set(fill, []);
        batches.get(fill).push(shape);
      });
      batches.forEach((shapes, fill) => {
        context.beginPath();
        shapes.forEach((shape) => path(useCoarse ? shape.coarse : shape));
        context.fillStyle = fill;
        context.fill();
        context.strokeStyle = colors.border;
        context.lineWidth = 0.6;
        context.stroke();
      });

      const { selectedId: selected } = scene.current;
      globe.shapes
        .filter(({ id }) => id === selected || id === hovered)
        .forEach((shape) => {
          context.beginPath();
          path(useCoarse ? shape.coarse : shape);
          if (shape.id === selected) {
            context.fillStyle = colors.ink;
            context.fill();
          }
          context.strokeStyle = colors.ink;
          context.lineWidth = 2;
          context.stroke();
        });

      const dotSize = 2.4 + view.zoom * 0.5;
      globe.dots.forEach(({ id, point }) => {
        if (!isFacing(point)) return;
        const active = id === selected || id === hovered;
        if (!active && !isLit(id)) return;
        const [x, y] = projection(point);
        context.beginPath();
        context.arc(x, y, active ? dotSize + 2 : dotSize, 0, 2 * Math.PI);
        context.fillStyle = id === selected ? colors.ink : tints.get(id);
        context.fill();
        context.strokeStyle = colors.ink;
        context.lineWidth = active ? 2 : 1;
        context.stroke();
      });

      // Shade the edge so that the disc reads as a ball.
      const shade = context.createRadialGradient(
        middle - radius * 0.2,
        middle - radius * 0.25,
        radius * 0.62,
        middle,
        middle,
        radius,
      );
      shade.addColorStop(0, "rgba(4, 25, 40, 0)");
      shade.addColorStop(1, "rgba(4, 25, 40, 0.34)");
      context.beginPath();
      path({ type: "Sphere" });
      context.fillStyle = shade;
      context.fill();
    };

    const moveBy = (dx, dy) => {
      const degrees = 180 / Math.PI / projection.scale();
      view.center = [
        ((view.center[0] - dx * degrees + 540) % 360) - 180,
        clamp(view.center[1] + dy * degrees, -85, 85),
      ];
    };

    const tick = (time) => {
      frame = 0;
      const elapsed = Math.min(time - lastTime, 50);
      lastTime = time;
      let moving = false;

      if (turn) {
        const progress = clamp((time - turn.start) / turn.duration, 0, 1);
        const eased = 1 - (1 - progress) ** 3;
        view.center = turn.path(eased);
        view.zoom = turn.from + (turn.to - turn.from) * eased;
        if (progress === 1) turn = null;
        moving = true;
      } else if (spin) {
        moveBy(spin[0] * elapsed, spin[1] * elapsed);
        const slowdown = Math.exp(-elapsed / 350);
        spin = [spin[0] * slowdown, spin[1] * slowdown];
        if (Math.hypot(...spin) < 0.02) spin = null;
        moving = true;
      } else if (!view.touched && !calm) {
        // Turn slowly until the visitor takes over.
        view.center = [
          ((view.center[0] - elapsed * 0.006 + 540) % 360) - 180,
          view.center[1],
        ];
        moving = true;
      }

      draw(moving || Boolean(drag?.moved));
      if (moving && onScreen) request();
    };

    const request = () => {
      if (frame) return;
      frame = requestAnimationFrame((time) => {
        if (time - lastTime > 200) lastTime = time;
        tick(time);
      });
    };

    const turnTo = (center, zoom) => {
      view.touched = true;
      spin = null;
      if (calm) {
        view.center = center;
        view.zoom = zoom;
        turn = null;
      } else {
        turn = {
          path: geoInterpolate(view.center, center),
          from: view.zoom,
          to: zoom,
          start: performance.now(),
          duration: 750,
        };
      }
      setZoomLevel(zoom);
      request();
    };

    const setZoom = (zoom) => {
      turn = null;
      view.touched = true;
      view.zoom = clamp(zoom, MIN_ZOOM, MAX_ZOOM);
      setZoomLevel(view.zoom);
      request();
    };

    const countryAt = (x, y, reach) => {
      const middle = size / 2;
      if (Math.hypot(x - middle, y - middle) > projection.scale()) return null;

      let nearest = null;
      let best = reach;
      globe.dots.forEach(({ id, point }) => {
        if (!isFacing(point) || !isLit(id)) return;
        const [dotX, dotY] = projection(point);
        const distance = Math.hypot(dotX - x, dotY - y);
        if (distance < best) {
          best = distance;
          nearest = id;
        }
      });
      if (nearest) return nearest;

      const point = projection.invert([x, y]);
      return (
        globe.shapes.find(
          (shape) => inBounds(shape.bounds, point) && geoContains(shape, point),
        )?.id ?? null
      );
    };

    const pointers = new Map();
    let pinch = null;
    const position = (event) => {
      const box = canvas.getBoundingClientRect();
      return [event.clientX - box.left, event.clientY - box.top];
    };
    const gap = () => {
      const [a, b] = [...pointers.values()];
      return Math.hypot(a[0] - b[0], a[1] - b[1]);
    };

    const onDown = (event) => {
      if (event.button) return;
      canvas.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, position(event));
      view.touched = true;
      turn = null;
      spin = null;
      if (pointers.size === 2) {
        pinch = { gap: gap(), zoom: view.zoom };
        drag = null;
      } else {
        drag = {
          start: position(event),
          last: position(event),
          time: event.timeStamp,
          speed: [0, 0],
          moved: false,
        };
      }
    };

    const onMove = (event) => {
      const [x, y] = position(event);
      if (!pointers.has(event.pointerId)) {
        const id = countryAt(x, y, 8);
        if (id !== hovered) {
          hovered = id;
          canvas.style.cursor = id ? "pointer" : "grab";
          request();
        }
        return;
      }
      pointers.set(event.pointerId, [x, y]);
      if (pinch && pointers.size === 2) {
        setZoom((pinch.zoom * gap()) / pinch.gap);
        return;
      }
      if (!drag) return;
      if (!drag.moved) {
        const distance = Math.hypot(x - drag.start[0], y - drag.start[1]);
        if (distance < 6) return;
        drag.moved = true;
        hovered = null;
        canvas.style.cursor = "grabbing";
      }
      const dx = x - drag.last[0];
      const dy = y - drag.last[1];
      const elapsed = Math.max(event.timeStamp - drag.time, 1);
      drag.speed = [
        drag.speed[0] * 0.6 + (dx / elapsed) * 0.4,
        drag.speed[1] * 0.6 + (dy / elapsed) * 0.4,
      ];
      drag.last = [x, y];
      drag.time = event.timeStamp;
      moveBy(dx, dy);
      request();
    };

    const onUp = (event) => {
      if (!pointers.delete(event.pointerId)) return;
      if (drag && event.type === "pointerup") {
        if (drag.moved) {
          if (!calm && event.timeStamp - drag.time < 60) spin = drag.speed;
        } else {
          const reach = event.pointerType === "mouse" ? 8 : 16;
          setSelectedId(countryAt(...position(event), reach));
        }
      }
      drag = null;
      if (pointers.size < 2) pinch = null;
      canvas.style.cursor = "grab";
      request();
    };

    const onLeave = () => {
      if (!hovered) return;
      hovered = null;
      request();
    };

    // Two fingers zoom the globe instead of the page.
    const onTouchMove = (event) => {
      if (event.touches.length === 2) event.preventDefault();
    };

    const onKey = (event) => {
      const moves = {
        ArrowLeft: [40, 0],
        ArrowRight: [-40, 0],
        ArrowUp: [0, 40],
        ArrowDown: [0, -40],
      };
      if (!moves[event.key]) return;
      event.preventDefault();
      view.touched = true;
      turn = null;
      moveBy(...moves[event.key]);
      request();
    };

    const resizer = new ResizeObserver(() => {
      size = canvas.clientWidth;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = size * ratio;
      canvas.height = size * ratio;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      draw();
      request();
    });
    const watcher = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      if (onScreen) request();
    });
    resizer.observe(canvas);
    watcher.observe(canvas);

    const listeners = [
      ["pointerdown", onDown],
      ["pointermove", onMove],
      ["pointerup", onUp],
      ["pointercancel", onUp],
      ["pointerleave", onLeave],
      ["keydown", onKey],
      ["touchmove", onTouchMove, { passive: false }],
    ];
    listeners.forEach((args) => canvas.addEventListener(...args));

    engine.current = {
      redraw: request,
      turnTo,
      zoomBy: (factor) =>
        turnTo(view.center, clamp(view.zoom * factor, MIN_ZOOM, MAX_ZOOM)),
    };

    return () => {
      cancelAnimationFrame(frame);
      resizer.disconnect();
      watcher.disconnect();
      listeners.forEach((args) => canvas.removeEventListener(...args));
      engine.current = null;
    };
  }, [globe, countries, theme]);

  // Follow the region filter and a search that leaves one country. The first
  // run is skipped when returning to the page, so the old view stays.
  const followed = useRef(`${region}|${soleMatch}`);
  const isNewView = !view.touched && (region || soleMatch);
  useEffect(() => {
    if (!globe) return;
    const target = `${region}|${soleMatch}`;
    if (followed.current === target && !isNewView) return;
    followed.current = target;

    if (soleMatch) {
      const found = viewOf(globe, soleMatch);
      setSelectedId(soleMatch);
      if (found) engine.current?.turnTo(found.center, found.zoom);
      return;
    }
    setSelectedId(null);
    if (region) {
      engine.current?.turnTo(
        regionCenters[region],
        region === "Europe" ? 2.4 : 1.15,
      );
    }
  }, [globe, region, soleMatch, isNewView]);

  if (isError) return null;

  const selected = countries.find(({ cca2 }) => cca2 === selectedId);

  return (
    <section className="globe" aria-label="Globe">
      <canvas
        ref={canvasRef}
        tabIndex={0}
        role="img"
        aria-label="Globe with every country. Turn it with the arrow keys. The list below has the same countries."
        style={{ touchAction: zoomLevel > 1.05 ? "none" : "pan-y" }}
      />
      <div className="globe-zoom">
        <button
          aria-label="Zoom in"
          disabled={zoomLevel >= MAX_ZOOM}
          onClick={() => engine.current?.zoomBy(1.7)}
        >
          <Icon name="plus" />
        </button>
        <button
          aria-label="Zoom out"
          disabled={zoomLevel <= MIN_ZOOM}
          onClick={() => engine.current?.zoomBy(1 / 1.7)}
        >
          <Icon name="minus" />
        </button>
      </div>
      <div className="globe-info" aria-live="polite">
        {selected ? (
          <Link
            to={`/country/${selected.cca2}`}
            className="globe-card"
            data-region={selected.region}
          >
            <img className="flag" src={selected.flags.svg} alt="" />
            <span>
              <strong>{selected.name.common}</strong>
              {selected.capital[0] && <span>{selected.capital[0]}</span>}
            </span>
            <span className="globe-open">See details</span>
          </Link>
        ) : (
          <p>Drag to turn the globe. Tap a country to see it.</p>
        )}
      </div>
    </section>
  );
};

export default Globe;
