using System.Security.Claims;
using Backend.Services.Carts;
using Backend.Services.Common;
using Backend.Services.DTOs;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Backend.Web.Controllers;

/// <summary>The signed-in user's own cart. The user is taken from the token, never from the request.</summary>
[ApiController]
[Route("api/cart")]
[Authorize]
public class CartController(ICartService carts) : ControllerBase
{
    private int UserId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    [HttpGet]
    public async Task<ActionResult<CartDto>> Get() => Ok(await carts.GetAsync(UserId));

    [HttpPost("items")]
    public async Task<ActionResult<CartDto>> AddItem(AddCartItemRequest request) =>
        Respond(await carts.AddItemAsync(UserId, request.ProductId, request.Quantity));

    [HttpPut("items/{productId:int}")]
    public async Task<ActionResult<CartDto>> UpdateItem(int productId, UpdateCartItemRequest request) =>
        Respond(await carts.UpdateItemAsync(UserId, productId, request.Quantity));

    [HttpDelete("items/{productId:int}")]
    public async Task<ActionResult<CartDto>> RemoveItem(int productId) =>
        Respond(await carts.RemoveItemAsync(UserId, productId));

    private ActionResult<CartDto> Respond(Result<CartDto> result) =>
        result.IsSuccess ? Ok(result.Value) : this.ToProblem(result);
}
