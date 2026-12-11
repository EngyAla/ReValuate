import spaces
import gradio as gr
from fastapi.routing import APIRoute
from main import GarmentInput, predict_price, predict_usage

@spaces.GPU
def _gpu_warmup():
    pass

def test_api(
    category, type_, brand, material,
    condition, pilling, size, season,
    stains, smell, holes, styleholes,
    pattern, trend, cut_str, colors_str
):
    cut_list = [x.strip() for x in cut_str.split(",") if x.strip()]
    colors_list = [x.strip() for x in colors_str.split(",") if x.strip()]

    garment = GarmentInput(
        cut=cut_list,
        stains=stains,
        smell=smell,
        season=season,
        condition=int(condition),
        pattern=pattern,
        material=material,
        pilling=int(pilling),
        size=size,
        holes=holes,
        colors=colors_list,
        trend=trend,
        category=category,
        brand=brand,
        type=type_,
        styleholes=bool(styleholes),
    )
    return predict_price(garment), predict_usage(garment)

with gr.Blocks(title="ReValuate API") as demo:
    gr.Markdown("# ReValuate Clothing Price & Usage API")
    gr.Markdown("Live Endpoints: **`POST /predict/price`** & **`POST /predict/usage`**")

    with gr.Row():
        category = gr.Textbox(value="Ladies", label="1. Category")
        type_ = gr.Textbox(value="Top", label="2. Type")
        brand = gr.Textbox(value="H&M", label="3. Brand")
        material = gr.Textbox(value="100% Cotton", label="4. Material")

    with gr.Row():
        condition = gr.Slider(1, 5, value=4, step=1, label="5. Condition (1-5)")
        pilling = gr.Slider(1, 5, value=5, step=1, label="6. Pilling (1-5)")
        size = gr.Textbox(value="M", label="7. Size")
        season = gr.Textbox(value="All", label="8. Season")

    with gr.Row():
        stains = gr.Textbox(value="No Stains", label="9. Stains")
        smell = gr.Textbox(value="No Smell", label="10. Smell")
        holes = gr.Textbox(value="No Holes", label="11. Holes")
        styleholes = gr.Checkbox(value=False, label="12. Styleholes")

    with gr.Row():
        pattern = gr.Textbox(value="No Pattern", label="13. Pattern")
        trend = gr.Textbox(value="No Trend", label="14. Trend")
        cut_str = gr.Textbox(value="Regular, C-collar", label="15. Cut (comma-separated)")
        colors_str = gr.Textbox(value="Black, White", label="16. Colors (comma-separated)")

    btn = gr.Button("Test Both Models", variant="primary")
    with gr.Row():
        price_out = gr.JSON(label="POST /predict/price Response")
        usage_out = gr.JSON(label="POST /predict/usage Response")

    btn.click(
        test_api,
        inputs=[
            category, type_, brand, material,
            condition, pilling, size, season,
            stains, smell, holes, styleholes,
            pattern, trend, cut_str, colors_str
        ],
        outputs=[price_out, usage_out],
    )

if __name__ == "__main__":
    # ssr_mode=False disables the Node.js proxy so Python/FastAPI owns port 7860 directly
    demo.launch(server_name="0.0.0.0", server_port=7860, ssr_mode=False, prevent_thread_lock=True)

    # Insert FastAPI POST routes at index 0 BEFORE Gradio's catch-all route
    demo.app.router.routes.insert(0, APIRoute("/predict/price", endpoint=predict_price, methods=["POST"]))
    demo.app.router.routes.insert(0, APIRoute("/predict/usage", endpoint=predict_usage, methods=["POST"]))

    demo.block_thread()