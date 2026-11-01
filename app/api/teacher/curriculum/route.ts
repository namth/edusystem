import { NextResponse } from "next/server";
import { queryPg } from "@/lib/db-pg";
import { getAuthenticatedUserFromCookie } from "@/lib/auth";
import { IdGenerator } from "@/lib/id-generator";

// Helper to safely parse JSON curriculum tree
function parseCurriculum(raw: any): any[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

// Helper to find and remove an item from JSON tree
function removeItemFromTree(tree: any[], targetId: string): any[] {
  return tree
    .filter((node) => node.id !== targetId)
    .map((node) => {
      if (Array.isArray(node.children)) {
        return {
          ...node,
          children: removeItemFromTree(node.children, targetId),
        };
      }
      return node;
    });
}

// Helper to update an item in JSON tree recursively
function updateItemInTree(tree: any[], updatedItem: any): any[] {
  return tree.map((node) => {
    if (node.id === updatedItem.id) {
      return {
        ...node,
        ...updatedItem,
        children: node.children || updatedItem.children || [],
      };
    }
    if (Array.isArray(node.children)) {
      return {
        ...node,
        children: updateItemInTree(node.children, updatedItem),
      };
    }
    return node;
  });
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const courseId = searchParams.get("courseId") || "crs_01";
    const authUser = await getAuthenticatedUserFromCookie();

    if (!authUser) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const res = await queryPg(`SELECT id, title, curriculum FROM courses WHERE id = $1;`, [courseId]);
    if (res.rows.length === 0) {
      return NextResponse.json({ success: true, items: [] });
    }

    const items = parseCurriculum(res.rows[0].curriculum);
    return NextResponse.json({ success: true, items });
  } catch (err: any) {
    console.error("API /api/teacher/curriculum GET Error:", err);
    return NextResponse.json({ success: false, error: err.message || "Lỗi nạp chương trình học." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const authUser = await getAuthenticatedUserFromCookie();
    if (!authUser) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const courseId = body.courseId || body.course_id || "crs_01";
    const parentId = body.parentId !== undefined ? body.parentId : body.parent_id !== undefined ? body.parent_id : null;
    const title = body.title;
    const type = body.type || "LESSON";
    const examId = body.examId !== undefined ? body.examId : body.exam_id !== undefined ? body.exam_id : null;

    if (!title?.trim()) {
      return NextResponse.json({ success: false, error: "Vui lòng nhập tên bài học/đề thi/chương." }, { status: 400 });
    }

    const res = await queryPg(`SELECT id, curriculum FROM courses WHERE id = $1;`, [courseId]);
    let curriculum = parseCurriculum(res.rows[0]?.curriculum);

    const newItemId = IdGenerator.curriculumItem(type);
    const newItem: any = {
      id: newItemId,
      title: title.trim(),
      type: type,
      exam_id: type !== "UNIT" ? examId : null,
    };
    if (type === "UNIT") {
      newItem.children = [];
    }

    if (type === "UNIT") {
      curriculum.push(newItem);
    } else if (parentId) {
      let inserted = false;
      function insertChildRecursively(nodes: any[]): any[] {
        return nodes.map((node) => {
          if (node.id === parentId) {
            inserted = true;
            const children = Array.isArray(node.children) ? node.children : [];
            return {
              ...node,
              children: [...children, newItem],
            };
          }
          if (Array.isArray(node.children)) {
            return {
              ...node,
              children: insertChildRecursively(node.children),
            };
          }
          return node;
        });
      }
      curriculum = insertChildRecursively(curriculum);
      if (!inserted) {
        curriculum.push(newItem);
      }
    } else {
      curriculum.push(newItem);
    }

    if (res.rows.length === 0) {
      await queryPg(
        `INSERT INTO courses (id, title, curriculum) VALUES ($1, $2, $3::jsonb);`,
        [courseId, "Khóa Học Mới", JSON.stringify(curriculum)]
      );
    } else {
      await queryPg(
        `UPDATE courses SET curriculum = $1::jsonb WHERE id = $2;`,
        [JSON.stringify(curriculum), courseId]
      );
    }

    // Polyglot Sync to Neo4j if item is linked to an exam
    if (examId) {
      try {
        const { syncCourseExam } = await import("@/lib/neo4j");
        await syncCourseExam(courseId, res.rows[0]?.title || "Course", examId, title.trim());
      } catch (neoErr) {
        console.warn("Neo4j curriculum sync warning:", neoErr);
      }
    }

    return NextResponse.json({
      success: true,
      itemId: newItemId,
      items: curriculum,
      message: "Đã tạo mục chương trình học mới thành công!",
    });
  } catch (err: any) {
    console.error("API /api/teacher/curriculum POST Error:", err);
    return NextResponse.json({ success: false, error: err.message || "Lỗi tạo bài học/đề thi." }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const authUser = await getAuthenticatedUserFromCookie();
    if (!authUser) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const courseId = body.courseId || body.course_id || "crs_01";

    // If whole curriculum array is passed directly
    if (Array.isArray(body.curriculum)) {
      await queryPg(`UPDATE courses SET curriculum = $1::jsonb WHERE id = $2;`, [JSON.stringify(body.curriculum), courseId]);
      return NextResponse.json({ success: true, items: body.curriculum, message: "Đã cập nhật toàn bộ lộ trình học thành công!" });
    }

    const itemsToUpdate = Array.isArray(body.items) ? body.items : [body];
    const res = await queryPg(`SELECT id, curriculum FROM courses WHERE id = $1;`, [courseId]);
    let curriculum = parseCurriculum(res.rows[0]?.curriculum);

    for (const item of itemsToUpdate) {
      if (!item || !item.id) continue;
      curriculum = updateItemInTree(curriculum, item);
    }

    await queryPg(`UPDATE courses SET curriculum = $1::jsonb WHERE id = $2;`, [JSON.stringify(curriculum), courseId]);

    return NextResponse.json({ success: true, items: curriculum, message: "Đã cập nhật bài học/đề thi thành công!" });
  } catch (err: any) {
    console.error("API /api/teacher/curriculum PUT Error:", err);
    return NextResponse.json({ success: false, error: err.message || "Lỗi cập nhật bài học/đề thi." }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const authUser = await getAuthenticatedUserFromCookie();
    if (!authUser) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const itemId = searchParams.get("id");
    const courseId = searchParams.get("courseId") || "crs_01";

    if (!itemId) {
      return NextResponse.json({ success: false, error: "Missing itemId" }, { status: 400 });
    }

    const res = await queryPg(`SELECT id, curriculum FROM courses WHERE id = $1;`, [courseId]);
    let curriculum = parseCurriculum(res.rows[0]?.curriculum);

    curriculum = removeItemFromTree(curriculum, itemId);

    await queryPg(`UPDATE courses SET curriculum = $1::jsonb WHERE id = $2;`, [JSON.stringify(curriculum), courseId]);

    return NextResponse.json({ success: true, items: curriculum, message: "Đã xóa mục khỏi chương trình!" });
  } catch (err: any) {
    console.error("API /api/teacher/curriculum DELETE Error:", err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
