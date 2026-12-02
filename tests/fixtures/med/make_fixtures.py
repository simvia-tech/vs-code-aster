"""Regenerate the MED fixtures and their reference outputs.

Local-only helper, run by hand with medcoupling installed (never in CI):

    python tests/fixtures/med/make_fixtures.py

For each mesh it writes `<name>.med`, then the outputs of the medcoupling-based
converters as references: `<name>.obj` (python/med2obj.py) and `<name>.groups.json`
(python/mesh_groups.py). tests/unit/medReader.test.ts checks that the TypeScript
reader produces the same geometry and groups.
"""

import json
import pathlib as pl
import subprocess
import sys

import medcoupling as mc

HERE = pl.Path(__file__).parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(ROOT / "python"))
from mesh_groups import read_mesh_groups  # noqa: E402


def group(name, ids):
    arr = mc.DataArrayInt(list(ids))
    arr.setName(name)
    return arr


def umesh(name, dim, coords, cells):
    m = mc.MEDCouplingUMesh(name, dim)
    m.setCoords(coords)
    m.allocateCells(len(cells))
    for kind, conn in cells:
        m.insertNextCell(kind, list(conn))
    m.finishInsertingCells()
    return m


def cartesian(nx, ny, nz):
    """Unit box split into nx*ny*nz hexahedra, as an unstructured mesh."""
    axes = []
    for n in (nx, ny, nz):
        a = mc.DataArrayDouble([i / n for i in range(n + 1)])
        axes.append(a)
    c = mc.MEDCouplingCMesh("box")
    c.setCoords(*axes)
    return c.buildUnstructured()


def faces_where(mesh3d, predicate):
    """Skin faces whose barycenter satisfies predicate(x, y, z)."""
    skin = mesh3d.computeSkin()
    bary = skin.computeIsoBarycenterOfNodesPerCell()
    ids = [i for i in range(skin.getNumberOfCells()) if predicate(*bary[i].getValues())]
    return skin[ids]


def nodes_where(mesh, predicate):
    coords = mesh.getCoords()
    return [i for i in range(coords.getNumberOfTuples()) if predicate(*coords[i].getValues())]


def box_with_groups(name, vol):
    """A volume mesh with two volume groups, face groups on two sides and node groups."""
    vol.setName(name)
    n = vol.getNumberOfCells()
    bary = vol.computeIsoBarycenterOfNodesPerCell()
    left = [i for i in range(n) if bary[i].getValues()[0] < 0.5]
    right = [i for i in range(n) if bary[i].getValues()[0] >= 0.5]
    bottom = faces_where(vol, lambda x, y, z: abs(z) < 1e-9)
    top = faces_where(vol, lambda x, y, z: abs(z - 1) < 1e-9)
    faces = mc.MEDCouplingUMesh.MergeUMeshesOnSameCoords([bottom, top])
    faces.setName(name)
    f = mc.MEDFileUMesh()
    f.setMeshAtLevel(0, vol)
    f.setMeshAtLevel(-1, faces)
    f.setGroupsAtLevel(0, [group("LEFT", left), group("RIGHT", right), group("ALL", range(n))])
    nb = bottom.getNumberOfCells()
    f.setGroupsAtLevel(
        -1, [group("BOTTOM", range(nb)), group("TOP", range(nb, faces.getNumberOfCells()))]
    )
    f.setGroupsAtLevel(
        1,
        [
            group("ORIGIN", nodes_where(vol, lambda x, y, z: x + y + z < 1e-9)),
            group("X1", nodes_where(vol, lambda x, y, z: abs(x - 1) < 1e-9)),
            # Non-ASCII names are stored as UTF-8.
            group("Extrudé côté", nodes_where(vol, lambda x, y, z: abs(y) < 1e-9)),
        ],
    )
    return f


def hexa8():
    return box_with_groups("hexa8", cartesian(2, 2, 2))


def tetra4():
    vol = cartesian(2, 2, 2)
    vol.simplexize(mc.PLANAR_FACE_5)
    return box_with_groups("tetra4", vol)


def hexa20():
    vol = cartesian(2, 1, 1)
    vol.convertLinearCellsToQuadratic(0)
    return box_with_groups("hexa20", vol)


def tetra10():
    vol = cartesian(1, 1, 1)
    vol.simplexize(mc.PLANAR_FACE_5)
    vol.convertLinearCellsToQuadratic(0)
    return box_with_groups("tetra10", vol)


def mixed_3d():
    """Hexahedron with a prism on one side and a pyramid on top, a shell fin that is
    not on the skin, a beam, a point element and a node used by no cell."""
    xyz = [
        (0, 0, 0),
        (1, 0, 0),
        (1, 1, 0),
        (0, 1, 0),  # 0-3 hexa bottom
        (0, 0, 1),
        (1, 0, 1),
        (1, 1, 1),
        (0, 1, 1),  # 4-7 hexa top
        (2, 0.5, 0),
        (2, 0.5, 1),  # 8-9 prism apexes
        (0.5, 0.5, 1.5),  # 10 pyramid apex
        (-1, 0, 0),
        (-1, 0, 1),  # 11-12 shell fin
        (0.5, 0.5, 3),  # 13 beam end
        (10, 10, 10),  # 14 orphan
    ]
    coords = mc.DataArrayDouble([float(v) for p in xyz for v in p], len(xyz), 3)
    # MED stores cells grouped by type, in its type order: list them that way.
    vol = umesh(
        "mixed",
        3,
        coords,
        [
            (mc.NORM_PYRA5, [4, 5, 6, 7, 10]),
            (mc.NORM_PENTA6, [1, 2, 8, 5, 6, 9]),
            (mc.NORM_HEXA8, [0, 3, 2, 1, 4, 7, 6, 5]),
        ],
    )
    shells = umesh(
        "mixed",
        2,
        coords,
        [
            (mc.NORM_TRI3, [1, 2, 8]),  # coincides with a skin face
            (mc.NORM_QUAD4, [11, 0, 4, 12]),  # fin, not on the skin
            (mc.NORM_QUAD4, [0, 1, 2, 3]),  # coincides with a skin face
        ],
    )
    beams = umesh("mixed", 1, coords, [(mc.NORM_SEG2, [10, 13])])
    points = umesh("mixed", 0, coords, [(mc.NORM_POINT1, [13])])
    f = mc.MEDFileUMesh()
    f.setMeshAtLevel(0, vol)
    f.setMeshAtLevel(-1, shells)
    f.setMeshAtLevel(-2, beams)
    f.setMeshAtLevel(-3, points)
    f.setGroupsAtLevel(0, [group("HEX", [2]), group("CAPS", [0, 1])])
    f.setGroupsAtLevel(-1, [group("FIN", [1]), group("BASE", [0, 2])])
    f.setGroupsAtLevel(-2, [group("BEAM", [0])])
    f.setGroupsAtLevel(1, [group("TIP", [13]), group("LONELY", [14])])
    return f


def plate_2d():
    """2D mesh of quadrangles and triangles with edge and node groups."""
    xyz = [(0, 0), (1, 0), (2, 0), (0, 1), (1, 1), (2, 1), (1.5, 1.5), (5, 5)]
    coords = mc.DataArrayDouble([float(v) for p in xyz for v in p], len(xyz), 2)
    surf = umesh(
        "plate",
        2,
        coords,
        [
            (mc.NORM_TRI3, [4, 5, 6]),
            (mc.NORM_QUAD4, [0, 1, 4, 3]),
            (mc.NORM_QUAD4, [1, 2, 5, 4]),
        ],
    )
    edges = umesh(
        "plate",
        1,
        coords,
        [
            (mc.NORM_SEG2, [0, 1]),
            (mc.NORM_SEG2, [1, 2]),
            (mc.NORM_SEG2, [3, 0]),
        ],
    )
    f = mc.MEDFileUMesh()
    f.setMeshAtLevel(0, surf)
    f.setMeshAtLevel(-1, edges)
    f.setGroupsAtLevel(0, [group("QUADS", [1, 2]), group("TRI", [0])])
    f.setGroupsAtLevel(-1, [group("BASE", [0, 1]), group("LEFT", [2])])
    f.setGroupsAtLevel(1, [group("CORNER", [0]), group("FAR", [7])])
    return f


def quad8_2d():
    """Quadratic 2D mesh (QUAD8, TRI6)."""
    xyz = [(0, 0), (1, 0), (1, 1), (0, 1), (2, 0.5)]
    coords = mc.DataArrayDouble([float(v) for p in xyz for v in p], len(xyz), 2)
    surf = umesh(
        "quad8",
        2,
        coords,
        [
            (mc.NORM_TRI3, [1, 4, 2]),
            (mc.NORM_QUAD4, [0, 1, 2, 3]),
        ],
    )
    surf.convertLinearCellsToQuadratic(0)
    f = mc.MEDFileUMesh()
    f.setMeshAtLevel(0, surf)
    f.setGroupsAtLevel(0, [group("Q", [1]), group("T", [0])])
    return f


def beams_1d():
    """1D mesh: a frame of beams, with groups."""
    xyz = [(0, 0, 0), (1, 0, 0), (2, 0, 0), (2, 1, 0), (2, 1, 1)]
    coords = mc.DataArrayDouble([float(v) for p in xyz for v in p], len(xyz), 3)
    lines = umesh("frame", 1, coords, [(mc.NORM_SEG2, [i, i + 1]) for i in range(4)])
    f = mc.MEDFileUMesh()
    f.setMeshAtLevel(0, lines)
    f.setGroupsAtLevel(0, [group("SPAN", [0, 1]), group("POST", [2, 3])])
    f.setGroupsAtLevel(1, [group("FIXED", [0])])
    return f


FIXTURES = {
    "hexa8": hexa8,
    "tetra4": tetra4,
    "hexa20": hexa20,
    "tetra10": tetra10,
    "mixed-3d": mixed_3d,
    "plate-2d": plate_2d,
    "quad8-2d": quad8_2d,
    "beams-1d": beams_1d,
}


def main():
    for name, build in FIXTURES.items():
        med = HERE / f"{name}.med"
        med.unlink(missing_ok=True)
        build().write(str(med), 2)
        subprocess.run(
            [
                sys.executable,
                str(ROOT / "python" / "med2obj.py"),
                "-i",
                str(med),
                "-o",
                str(HERE / f"{name}.obj"),
            ],
            check=True,
            capture_output=True,
        )
        groups = read_mesh_groups(med)
        (HERE / f"{name}.groups.json").write_text(json.dumps(groups, indent=2) + "\n")
        print(f"{name}: {med.stat().st_size} bytes")


if __name__ == "__main__":
    main()
